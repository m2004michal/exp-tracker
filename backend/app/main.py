from fastapi import FastAPI, UploadFile, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import insert as pg_insert

from .database import engine, Base, get_db
from .models import User, Account, Payment, Category, CategoryOverride
from .csv_parser import parse_mbank_csv
from .schemas import PaymentOut, AccountOut, UserOut, UploadResult, CategoryOut, CategoryAssign
from .classifier import classify_all_uncategorized, reclassify_by_title, _title_core
from .seed_categories import seed_default_categories

app = FastAPI(title="ExpTracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables
Base.metadata.create_all(bind=engine)

# Add category_id column to payments if missing (existing table won't get new columns from create_all)
with engine.connect() as conn:
    cols = [c["name"] for c in inspect(engine).get_columns("payments")]
    if "category_id" not in cols:
        conn.execute(text("ALTER TABLE payments ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL"))
        conn.commit()

# Seed categories and classify uncategorized payments
with Session(engine) as db:
    seed_default_categories(db)
    classified = classify_all_uncategorized(db)
    if classified:
        db.commit()


def _payment_to_out(p: Payment) -> PaymentOut:
    return PaymentOut(
        id=p.id,
        booking_date=p.booking_date,
        operation_date=p.operation_date,
        operation_type=p.operation_type,
        title=p.title,
        sender_receiver=p.sender_receiver,
        counterparty_account=p.counterparty_account,
        card_used=p.card_used,
        amount=p.amount,
        category_id=p.category_id,
        category_name=p.category.name if p.category else None,
        category_color=p.category.color if p.category else None,
    )


# --- Categories ---

@app.get("/api/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.sort_order).all()


# --- Upload ---

@app.post("/api/upload", response_model=UploadResult)
async def upload_csv(file: UploadFile, db: Session = Depends(get_db)):
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only CSV files are supported")

    raw = await file.read()
    metadata, transactions = parse_mbank_csv(raw)

    if not transactions:
        raise HTTPException(400, "No transactions found in file")

    user = db.query(User).filter(User.name == metadata.client_name).first()
    if not user:
        user = User(name=metadata.client_name)
        db.add(user)
        db.flush()

    account = db.query(Account).filter(Account.account_number == metadata.account_number).first()
    if not account:
        card_number = None
        for t in transactions:
            if t.card_used and any(c.isalpha() for c in t.card_used):
                card_number = t.card_used
                break

        account = Account(
            user_id=user.id,
            account_number=metadata.account_number,
            account_type=metadata.account_type,
            currency=metadata.currency,
            card_number=card_number,
        )
        db.add(account)
        db.flush()

    inserted = 0
    for t in transactions:
        stmt = pg_insert(Payment).values(
            account_id=account.id,
            booking_date=t.booking_date,
            operation_date=t.operation_date,
            operation_type=t.operation_type,
            title=t.title,
            sender_receiver=t.sender_receiver,
            counterparty_account=t.counterparty_account,
            card_used=t.card_used,
            amount=t.amount,
        ).on_conflict_do_nothing(constraint="uq_payment_dedup")

        result = db.execute(stmt)
        if result.rowcount > 0:
            inserted += 1

    # Classify newly inserted (uncategorized) payments
    classify_all_uncategorized(db)
    db.commit()

    return UploadResult(
        user_name=metadata.client_name,
        account_number=metadata.account_number,
        total_in_file=len(transactions),
        inserted=inserted,
        skipped_duplicates=len(transactions) - inserted,
    )


# --- Users ---

@app.get("/api/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(User).all()


# --- Payments ---

SORTABLE_COLUMNS = {
    "booking_date": Payment.booking_date,
    "operation_date": Payment.operation_date,
    "operation_type": Payment.operation_type,
    "title": Payment.title,
    "amount": Payment.amount,
    "category_id": Payment.category_id,
}


def _apply_payment_filters(q, account_id: int, search: str, category_id: int | None, date_from: str | None = None, date_to: str | None = None):
    from datetime import date as dt_date
    q = q.filter(Payment.account_id == account_id)
    if search.strip():
        pattern = f"%{search.strip()}%"
        q = q.filter(
            Payment.title.ilike(pattern)
            | Payment.sender_receiver.ilike(pattern)
            | Payment.operation_type.ilike(pattern)
        )
    if category_id is not None:
        q = q.filter(Payment.category_id == category_id)
    if date_from:
        q = q.filter(Payment.booking_date >= dt_date.fromisoformat(date_from))
    if date_to:
        q = q.filter(Payment.booking_date <= dt_date.fromisoformat(date_to))
    return q


@app.get("/api/accounts/{account_id}/payments")
def list_payments(
    account_id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    sort: str = Query("booking_date"),
    order: str = Query("desc"),
    search: str = Query(""),
    category_id: int | None = Query(None),
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    db: Session = Depends(get_db),
):
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(404, "Account not found")

    q = _apply_payment_filters(db.query(Payment), account_id, search, category_id, date_from, date_to)

    col = SORTABLE_COLUMNS.get(sort, Payment.booking_date)
    order_clause = col.asc() if order == "asc" else col.desc()

    payments = q.order_by(order_clause, Payment.id.desc()).offset(offset).limit(limit).all()
    return [_payment_to_out(p) for p in payments]


@app.get("/api/accounts/{account_id}/payments/count")
def count_payments(
    account_id: int,
    search: str = Query(""),
    category_id: int | None = Query(None),
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    db: Session = Depends(get_db),
):
    q = _apply_payment_filters(db.query(Payment), account_id, search, category_id, date_from, date_to)
    return {"count": q.count()}


@app.get("/api/accounts/{account_id}/payments/summary")
def payment_summary(
    account_id: int,
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    db: Session = Depends(get_db),
):
    from sqlalchemy import func
    from datetime import date as dt_date

    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(404, "Account not found")

    q = db.query(
        func.count(Payment.id).label("total_count"),
        func.coalesce(func.sum(func.greatest(Payment.amount, 0)), 0).label("total_income"),
        func.coalesce(func.sum(func.least(Payment.amount, 0)), 0).label("total_expenses"),
    ).filter(Payment.account_id == account_id)

    if date_from:
        q = q.filter(Payment.booking_date >= dt_date.fromisoformat(date_from))
    if date_to:
        q = q.filter(Payment.booking_date <= dt_date.fromisoformat(date_to))

    rows = q.one()

    return {
        "total_count": rows.total_count,
        "total_income": float(rows.total_income),
        "total_expenses": float(rows.total_expenses),
    }


@app.get("/api/accounts/{account_id}/payments/by-category")
def payments_by_category(
    account_id: int,
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    db: Session = Depends(get_db),
):
    from sqlalchemy import func
    from datetime import date as dt_date

    q = (
        db.query(
            Category.id,
            Category.name,
            Category.color,
            Category.icon,
            Category.sort_order,
            func.count(Payment.id).label("count"),
            func.coalesce(func.sum(Payment.amount), 0).label("total"),
        )
        .join(Payment, Payment.category_id == Category.id)
        .filter(Payment.account_id == account_id)
    )

    if date_from:
        q = q.filter(Payment.booking_date >= dt_date.fromisoformat(date_from))
    if date_to:
        q = q.filter(Payment.booking_date <= dt_date.fromisoformat(date_to))

    rows = q.group_by(Category.id).order_by(Category.sort_order).all()

    return [
        {
            "category_id": r.id,
            "name": r.name,
            "color": r.color,
            "icon": r.icon,
            "count": r.count,
            "total": float(r.total),
        }
        for r in rows
    ]


@app.put("/api/payments/{payment_id}/category")
def assign_category(payment_id: int, body: CategoryAssign, db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(404, "Payment not found")

    category = db.query(Category).filter(Category.id == body.category_id).first()
    if not category:
        raise HTTPException(404, "Category not found")

    payment.category_id = body.category_id

    # Create/update override so future payments with same title auto-classify
    retrained = 0
    if payment.title and payment.title.strip():
        core = _title_core(payment.title).upper()
        if core:
            existing = db.query(CategoryOverride).filter(CategoryOverride.title == core).first()
            if existing:
                existing.category_id = body.category_id
            else:
                db.add(CategoryOverride(title=core, category_id=body.category_id))
            db.flush()
            retrained = reclassify_by_title(payment.title, body.category_id, db)

    db.commit()
    db.refresh(payment)
    return {
        "payment": _payment_to_out(payment),
        "retrained_count": retrained,
    }


@app.delete("/api/payments/{payment_id}")
def delete_payment(payment_id: int, db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(404, "Payment not found")
    db.delete(payment)
    db.commit()
    return {"deleted": payment_id}


@app.delete("/api/accounts/{account_id}")
def delete_account(account_id: int, db: Session = Depends(get_db)):
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(404, "Account not found")
    db.query(Payment).filter(Payment.account_id == account_id).delete()
    db.delete(account)
    db.commit()
    return {"deleted": account_id}


@app.post("/api/reclassify")
def reclassify_all(db: Session = Depends(get_db)):
    """Reset all payment categories and re-classify from scratch using rules and overrides."""
    from .classifier import classify_payment
    payments = db.query(Payment).all()
    count = 0
    for p in payments:
        new_cat = classify_payment(p.title, p.operation_type, db)
        if p.category_id != new_cat:
            p.category_id = new_cat
            count += 1
    db.commit()
    return {"reclassified": count}
