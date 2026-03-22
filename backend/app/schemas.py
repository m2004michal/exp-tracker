from datetime import date
from decimal import Decimal
from pydantic import BaseModel


class CategoryOut(BaseModel):
    id: int
    name: str
    icon: str
    color: str
    sort_order: int
    is_default: bool

    model_config = {"from_attributes": True}


class CategoryAssign(BaseModel):
    category_id: int


class PaymentOut(BaseModel):
    id: int
    booking_date: date
    operation_date: date
    operation_type: str
    title: str | None
    sender_receiver: str | None
    counterparty_account: str | None
    card_used: str | None
    amount: Decimal
    category_id: int | None = None
    category_name: str | None = None
    category_color: str | None = None

    model_config = {"from_attributes": True}


class AccountOut(BaseModel):
    id: int
    account_number: str
    account_type: str | None
    currency: str
    card_number: str | None

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    name: str
    accounts: list[AccountOut] = []

    model_config = {"from_attributes": True}


class UploadResult(BaseModel):
    user_name: str
    account_number: str
    total_in_file: int
    inserted: int
    skipped_duplicates: int
