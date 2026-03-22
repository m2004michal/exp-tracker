from sqlalchemy.orm import Session

from .models import Category, CategoryRule

DEFAULT_CATEGORIES = [
    ("Groceries", "shopping-cart", "#22c55e", 0),
    ("Restaurants & Food", "utensils", "#f97316", 1),
    ("Fuel & Transport", "fuel", "#3b82f6", 2),
    ("Subscriptions", "refresh-cw", "#8b5cf6", 3),
    ("Shopping & Retail", "shopping-bag", "#ec4899", 4),
    ("Health & Pharmacy", "heart", "#ef4444", 5),
    ("Entertainment", "film", "#a855f7", 6),
    ("Fees & Banking", "landmark", "#6b7280", 7),
    ("Transfers", "arrow-right-left", "#06b6d4", 8),
    ("Other", "help-circle", "#9ca3af", 9),
]

# (pattern, match_field, category_name, priority)
DEFAULT_RULES = [
    # Groceries
    ("LIDL", "title", "Groceries", 10),
    ("BIEDRONKA", "title", "Groceries", 10),
    ("ZABKA", "title", "Groceries", 10),
    ("KAUFLAND", "title", "Groceries", 10),
    ("AUCHAN", "title", "Groceries", 10),
    ("CARREFOUR", "title", "Groceries", 10),
    ("STOKROTKA", "title", "Groceries", 10),
    ("ALDI", "title", "Groceries", 10),
    ("NETTO", "title", "Groceries", 10),
    # Restaurants & Food
    ("MCDONALDS", "title", "Restaurants & Food", 10),
    ("KFC", "title", "Restaurants & Food", 10),
    ("KEBAB", "title", "Restaurants & Food", 10),
    ("PIZZA", "title", "Restaurants & Food", 10),
    ("SUBWAY", "title", "Restaurants & Food", 10),
    ("PYSZNE", "title", "Restaurants & Food", 10),
    ("RESTAURACJA", "title", "Restaurants & Food", 12),
    ("RESTAURANT", "title", "Restaurants & Food", 12),
    ("UBER EATS", "title", "Restaurants & Food", 15),
    ("EATS PENDING", "title", "Restaurants & Food", 15),
    ("POPEYES", "title", "Restaurants & Food", 10),
    ("COSTA COFFEE", "title", "Restaurants & Food", 10),
    ("COFFEE", "title", "Restaurants & Food", 5),
    # Fuel & Transport
    ("ORLEN", "title", "Fuel & Transport", 10),
    ("CIRCLE K", "title", "Fuel & Transport", 10),
    ("CIRCEL K", "title", "Fuel & Transport", 10),
    ("SHELL", "title", "Fuel & Transport", 10),
    ("BP ", "title", "Fuel & Transport", 10),
    ("BOLT", "title", "Fuel & Transport", 10),
    ("UBER", "title", "Fuel & Transport", 3),
    ("UBER *ONE", "title", "Subscriptions", 15),
    ("PARKING", "title", "Fuel & Transport", 10),
    ("MYJNIA", "title", "Fuel & Transport", 10),
    ("ORLENPAY", "title", "Fuel & Transport", 10),
    ("LOT", "title", "Fuel & Transport", 12),
    ("RYANAIR", "title", "Fuel & Transport", 12),
    ("WIZZAIR", "title", "Fuel & Transport", 12),
    ("PNR(", "title", "Fuel & Transport", 12),
    # Subscriptions
    ("APPLE.COM/BILL", "title", "Subscriptions", 10),
    ("NETFLIX", "title", "Subscriptions", 10),
    ("SPOTIFY", "title", "Subscriptions", 10),
    ("FIGMA", "title", "Subscriptions", 10),
    ("GITHUB", "title", "Subscriptions", 10),
    ("GOOGLE", "title", "Subscriptions", 10),
    ("ANTHROPIC", "title", "Subscriptions", 10),
    ("ATLASSIAN", "title", "Subscriptions", 10),
    ("NINTENDO", "title", "Subscriptions", 10),
    ("POSTALE", "title", "Subscriptions", 10),
    ("DIGITALOCEAN", "title", "Subscriptions", 10),
    ("DIGITALOCEA", "title", "Subscriptions", 10),
    ("GODADDY", "title", "Subscriptions", 10),
    ("HBO", "title", "Subscriptions", 10),
    ("MAX.COM", "title", "Subscriptions", 10),
    ("PRIME PMTS", "title", "Subscriptions", 10),
    # Shopping & Retail
    ("ALLEGRO", "title", "Shopping & Retail", 10),
    ("AMAZON", "title", "Shopping & Retail", 10),
    ("OLX", "title", "Shopping & Retail", 10),
    ("IKEA", "title", "Shopping & Retail", 10),
    ("CASTORAMA", "title", "Shopping & Retail", 10),
    ("EMPIK", "title", "Shopping & Retail", 10),
    ("TEMU", "title", "Shopping & Retail", 10),
    # Health & Pharmacy
    ("ROSSMANN", "title", "Health & Pharmacy", 10),
    ("APTEKA", "title", "Health & Pharmacy", 10),
    # Entertainment
    ("CINEMA", "title", "Entertainment", 10),
    ("CINEMA CITY", "title", "Entertainment", 10),
    ("MULTIKINO", "title", "Entertainment", 10),
    ("VALVE", "title", "Entertainment", 10),
    ("STEAM", "title", "Entertainment", 10),
    ("PLAYSTATION", "title", "Entertainment", 10),
    ("ZDROFIT", "title", "Entertainment", 10),
    # Fees & Banking (operation_type)
    ("OPLATA", "operation_type", "Fees & Banking", 5),
    ("ODSETKI", "operation_type", "Fees & Banking", 5),
    ("PROWIZJA", "operation_type", "Fees & Banking", 5),
    ("KAPITALIZACJA", "operation_type", "Fees & Banking", 5),
    ("PODATEK OD ODSETEK", "operation_type", "Fees & Banking", 5),
    ("OPLATA ZA SMS", "operation_type", "Fees & Banking", 5),
    ("OTWARCIE RACHUNKU", "operation_type", "Fees & Banking", 5),
    # Transfers (operation_type)
    ("PRZELEW NA TELEFON", "operation_type", "Transfers", 25),
    ("PRZELEW PRZYCHODZACY", "operation_type", "Transfers", 20),
    ("PRZELEW DO INNEGO BANKU", "operation_type", "Transfers", 20),
    ("PRZELEW WEWNETRZNY", "operation_type", "Transfers", 20),
    ("PRZELEW WLASNY", "operation_type", "Transfers", 20),
    ("PRZELEW ZEWNETRZNY", "operation_type", "Transfers", 20),
    ("PRZELEW MTRANSFER", "operation_type", "Transfers", 20),
    ("PRZELEW EXPRESS", "operation_type", "Transfers", 20),
    ("PRZELEW SEPA", "operation_type", "Transfers", 20),
    ("PRZEKAZ SEPA", "operation_type", "Transfers", 20),
    ("WPLATA", "operation_type", "Transfers", 20),
    ("BLIK P2P", "operation_type", "Transfers", 10),
    ("SPLATA", "operation_type", "Transfers", 10),
    # ATM withdrawals
    ("WYPLATA W BANKOMACIE", "operation_type", "Fuel & Transport", 5),
    ("BLIK WYPLATA ATM", "operation_type", "Fuel & Transport", 5),
    # Card and BLIK fallback
    ("PLATNOSC CYKLICZNA KARTA", "operation_type", "Subscriptions", 6),
    ("PLATNOSC BLIK W INTERNECIE", "operation_type", "Shopping & Retail", 2),
    ("PLATNOSC BLIK", "operation_type", "Shopping & Retail", 2),
    ("PLATNOSC KARTA W INTERNECIE", "operation_type", "Shopping & Retail", 2),
    ("PLATNOSC INTERNETOWA WYCHODZACA", "operation_type", "Transfers", 2),
    ("BLIK ZAKUP", "operation_type", "Shopping & Retail", 3),
    ("POS ZWROT", "operation_type", "Shopping & Retail", 3),
    ("ZAKUP FIZ UZYCIE KARTY", "operation_type", "Shopping & Retail", 1),
]


def seed_default_categories(db: Session) -> None:
    """Ensure default categories and rules exist (safe to run repeatedly)."""
    cat_map: dict[str, Category] = {c.name: c for c in db.query(Category).all()}

    for name, icon, color, sort_order in DEFAULT_CATEGORIES:
        if name not in cat_map:
            cat = Category(
                name=name,
                icon=icon,
                color=color,
                sort_order=sort_order,
                is_default=(name == "Other"),
            )
            db.add(cat)
            cat_map[name] = cat

    db.flush()

    existing_rules = {
        (r.match_field, r.match_pattern)
        for r in db.query(CategoryRule.match_field, CategoryRule.match_pattern).all()
    }

    for pattern, match_field, cat_name, priority in DEFAULT_RULES:
        cat = cat_map.get(cat_name)
        if not cat:
            continue
        key = (match_field, pattern)
        if key in existing_rules:
            continue
        db.add(
            CategoryRule(
                category_id=cat.id,
                match_field=match_field,
                match_pattern=pattern,
                priority=priority,
            )
        )

    db.commit()
