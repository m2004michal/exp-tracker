from sqlalchemy.orm import Session
from sqlalchemy import func

from .models import Category, CategoryRule, CategoryOverride, Payment


def classify_payment(title: str | None, operation_type: str, db: Session) -> int:
    """Returns the best category_id for a payment."""

    # 1. Check user overrides (highest priority)
    if title and title.strip():
        core = _title_core(title).upper()
        if core:
            override = (
                db.query(CategoryOverride)
                .filter(CategoryOverride.title == core)
                .first()
            )
            if override:
                return override.category_id

    # 2. Check keyword rules ordered by priority
    rules = db.query(CategoryRule).order_by(CategoryRule.priority.desc()).all()
    for rule in rules:
        target = title if rule.match_field == "title" else operation_type
        if target and rule.match_pattern.upper() in target.upper():
            return rule.category_id

    # 3. Fall back to default ("Other") category
    other = db.query(Category).filter(Category.is_default.is_(True)).first()
    return other.id if other else 1


def classify_all_uncategorized(db: Session) -> int:
    """Classify all payments with category_id IS NULL. Returns count updated."""
    payments = db.query(Payment).filter(Payment.category_id.is_(None)).all()
    count = 0
    for p in payments:
        cat_id = classify_payment(p.title, p.operation_type, db)
        p.category_id = cat_id
        count += 1
    if count:
        db.flush()
    return count


def _title_core(title: str) -> str:
    """Extract the core merchant name from a title, stripping transaction IDs, addresses, dates.

    EKONTO titles look like:
      "BookBeat a8470e6db1/Stockholm   DATA TRANSAKCJI: 2023-09-11"
      "UBER   * EATS PENDI/AMSTERDAM   DATA TRANSAKCJI: 2022-01-21"
      "LIDL 2085          /WARSZAWA    DATA TRANSAKCJI: 2024-03-15"
    Credit card titles look like:
      "UBER   * EATS PENDING"
      "LIDL 2085"

    We extract just the merchant name portion.
    """
    import re
    t = title.strip()

    # Remove "DATA TRANSAKCJI: ..." suffix
    idx = t.find("DATA TRANSAKCJI")
    if idx > 0:
        t = t[:idx].strip()

    # Remove "/City" suffix but keep URLs like "APPLE.COM/BILL"
    # Keep slash if preceded by a TLD-like pattern (.com, .pl, .io, etc.)
    slash_idx = t.find('/')
    if slash_idx > 0:
        before_slash = t[:slash_idx]
        is_url = bool(re.search(r'\.\w{2,4}$', before_slash))
        if not is_url:
            t = before_slash.strip()

    # Remove hex-like transaction IDs (8+ hex chars)
    t = re.sub(r'\s+[0-9a-f]{8,}\b', '', t, flags=re.IGNORECASE).strip()

    # Collapse multiple spaces
    t = re.sub(r'\s{2,}', ' ', t).strip()

    return t


def reclassify_by_title(title: str, category_id: int, db: Session) -> int:
    """Re-classify all payments whose title starts with the same core merchant name."""
    core = _title_core(title)
    if not core:
        return 0
    pattern = core.replace("%", "\\%").replace("_", "\\_") + "%"
    count = (
        db.query(Payment)
        .filter(Payment.title.ilike(pattern))
        .update({Payment.category_id: category_id}, synchronize_session="fetch")
    )
    return count
