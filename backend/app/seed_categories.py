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
    ("EATS PENDING", "title", "Restaurants & Food", 15),
    ("UBER EATS", "title", "Restaurants & Food", 15),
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
    # Shopping & Retail
    ("ALLEGRO", "title", "Shopping & Retail", 10),
    ("AMAZON", "title", "Shopping & Retail", 10),
    ("OLX", "title", "Shopping & Retail", 10),
    ("IKEA", "title", "Shopping & Retail", 10),
    ("CASTORAMA", "title", "Shopping & Retail", 10),
    ("EMPIK", "title", "Shopping & Retail", 10),
    # Health & Pharmacy
    ("ROSSMANN", "title", "Health & Pharmacy", 10),
    ("APTEKA", "title", "Health & Pharmacy", 10),
    # Entertainment
    ("CINEMA", "title", "Entertainment", 10),
    ("ZDROFIT", "title", "Entertainment", 10),
    # Fees & Banking (match on operation_type)
    ("OPŁATA", "operation_type", "Fees & Banking", 5),
    ("ODSETKI", "operation_type", "Fees & Banking", 5),
    ("PROWIZJA", "operation_type", "Fees & Banking", 5),
    ("KAPITALIZACJA", "operation_type", "Fees & Banking", 5),
    ("PODATEK OD ODSETEK", "operation_type", "Fees & Banking", 5),
    ("OPLATA ZA SMS", "operation_type", "Fees & Banking", 5),
    ("OPŁATA ZA KARTĘ", "operation_type", "Fees & Banking", 5),
    ("PROWIZJA ZA WPŁATĘ", "operation_type", "Fees & Banking", 5),
    ("OTWARCIE RACHUNKU", "operation_type", "Fees & Banking", 5),
    # Transfers (match on operation_type)
    ("SPŁATA", "operation_type", "Transfers", 5),
    ("PRZELEW WEWNĘTRZNY", "operation_type", "Transfers", 5),
    ("BLIK P2P", "operation_type", "Transfers", 5),
    ("PRZELEW WŁASNY", "operation_type", "Transfers", 5),
    ("PRZELEW ZEWNĘTRZNY", "operation_type", "Transfers", 5),
    ("PRZELEW WEWNĘTRZNY PRZYCHODZĄCY", "operation_type", "Transfers", 5),
    ("PRZELEW WEWNĘTRZNY WYCHODZĄCY", "operation_type", "Transfers", 5),
    ("PRZELEW MTRANSFER", "operation_type", "Transfers", 5),
    ("PRZELEW EXPRESS", "operation_type", "Transfers", 5),
    ("PRZELEW SEPA", "operation_type", "Transfers", 5),
    ("RĘCZNA SPŁATA", "operation_type", "Transfers", 5),
    ("WPŁATA WE WPŁATOMACIE", "operation_type", "Transfers", 5),
    # ATM withdrawals
    ("WYPŁATA W BANKOMACIE", "operation_type", "Fuel & Transport", 3),
    ("BLIK WYPŁATA ATM", "operation_type", "Fuel & Transport", 3),
    # BLIK purchases & returns
    ("BLIK ZAKUP", "operation_type", "Shopping & Retail", 3),
    ("POS ZWROT", "operation_type", "Shopping & Retail", 3),
]


def seed_default_categories(db: Session) -> None:
    """Insert default categories and rules if they don't exist."""
    existing = db.query(Category).count()
    if existing > 0:
        return

    cat_map: dict[str, Category] = {}
    for name, icon, color, sort_order in DEFAULT_CATEGORIES:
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

    for pattern, match_field, cat_name, priority in DEFAULT_RULES:
        cat = cat_map.get(cat_name)
        if cat:
            db.add(CategoryRule(
                category_id=cat.id,
                match_field=match_field,
                match_pattern=pattern,
                priority=priority,
            ))

    db.commit()
