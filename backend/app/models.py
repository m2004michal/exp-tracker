from sqlalchemy import Column, Integer, String, Boolean, Date, Numeric, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)

    accounts = relationship("Account", back_populates="user")


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    account_number = Column(String, nullable=False, unique=True)
    account_type = Column(String)
    currency = Column(String, default="PLN")
    card_number = Column(String)

    user = relationship("User", back_populates="accounts")
    payments = relationship("Payment", back_populates="account")


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False, unique=True)
    icon = Column(String, nullable=False, default="tag")
    color = Column(String, nullable=False, default="#6b7280")
    sort_order = Column(Integer, nullable=False, default=0)
    is_default = Column(Boolean, nullable=False, default=False)

    rules = relationship("CategoryRule", back_populates="category")
    overrides = relationship("CategoryOverride", back_populates="category")


class CategoryRule(Base):
    __tablename__ = "category_rules"

    id = Column(Integer, primary_key=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False)
    match_field = Column(String, nullable=False, default="title")
    match_pattern = Column(String, nullable=False)
    priority = Column(Integer, nullable=False, default=0)

    category = relationship("Category", back_populates="rules")

    __table_args__ = (
        UniqueConstraint("match_field", "match_pattern", name="uq_rule_field_pattern"),
    )


class CategoryOverride(Base):
    __tablename__ = "category_overrides"

    id = Column(Integer, primary_key=True)
    title = Column(String, nullable=False, unique=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False)

    category = relationship("Category", back_populates="overrides")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    booking_date = Column(Date, nullable=False)
    operation_date = Column(Date, nullable=False)
    operation_type = Column(String, nullable=False)
    title = Column(String)
    sender_receiver = Column(String)
    counterparty_account = Column(String)
    card_used = Column(String)
    amount = Column(Numeric(12, 2), nullable=False)

    account = relationship("Account", back_populates="payments")
    category = relationship("Category")

    __table_args__ = (
        UniqueConstraint(
            "account_id",
            "booking_date",
            "operation_date",
            "operation_type",
            "title",
            "amount",
            "sender_receiver",
            name="uq_payment_dedup",
        ),
    )
