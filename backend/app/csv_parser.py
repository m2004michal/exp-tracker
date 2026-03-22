"""Parser for mBank CSV export files (Windows-1250, semicolon-delimited).

Handles both credit card (8-column) and checking/EKONTO (9-column with balance) formats
by reading the header row to determine column positions.
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal


@dataclass
class CsvMetadata:
    client_name: str
    account_type: str
    currency: str
    account_number: str


@dataclass
class CsvTransaction:
    booking_date: date
    operation_date: date
    operation_type: str
    title: str
    sender_receiver: str
    counterparty_account: str
    card_used: str
    amount: Decimal


# Map header prefixes to field names. We match on short prefixes to handle
# encoding variations (Windows-1250 vs UTF-8 vs replacement chars).
HEADER_PREFIX_MAP = [
    ("#Kwota", "amount"),
    ("#Saldo", "balance"),
    ("#Data ksi", "booking_date"),
    ("#Data op", "operation_date"),
    ("#Opis", "operation_type"),
    ("#Tytu", "title"),
    ("#Nadawca", "sender_receiver"),
    ("#Numer konta", "counterparty_account"),
    ("#Numer karty", "card_used"),
]


def _parse_amount(s: str) -> Decimal:
    return Decimal(s.replace(",", ".").replace(" ", "").replace("\xa0", "").strip())


def parse_mbank_csv(raw_bytes: bytes) -> tuple[CsvMetadata, list[CsvTransaction]]:
    text = raw_bytes.decode("windows-1250")
    lines = text.splitlines()

    client_name = ""
    account_type = ""
    currency = "PLN"
    account_number = ""
    transactions: list[CsvTransaction] = []
    column_map: dict[str, int] = {}
    in_header = True

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        if stripped.startswith("#Klient;") or stripped == "#Klient;":
            if i + 1 < len(lines):
                client_name = lines[i + 1].strip().rstrip(";")
            continue

        if stripped.startswith("#Rodzaj rachunku"):
            if i + 1 < len(lines):
                account_type = lines[i + 1].strip().rstrip(";")
            continue

        if stripped.startswith("#Waluta"):
            if i + 1 < len(lines):
                currency = lines[i + 1].strip().rstrip(";")
            continue

        if stripped.startswith("#Numer rachunku"):
            if i + 1 < len(lines):
                raw = lines[i + 1].strip().rstrip(";")
                account_number = raw.replace("\x00", "").replace("\ufffd", "").strip()
            continue

        if stripped.startswith("#Data ksi"):
            # This is the column header row — parse column positions
            headers = stripped.rstrip(";").split(";")
            for idx, h in enumerate(headers):
                for prefix, field in HEADER_PREFIX_MAP:
                    if h.startswith(prefix):
                        column_map[field] = idx
                        break
            in_header = False
            continue

        if in_header:
            continue

        # Skip footer
        if stripped.startswith("Niniejszy"):
            break

        parts = stripped.split(";")

        # Use column_map if available, otherwise fall back to positional
        def col(field: str, fallback: int) -> int:
            return column_map.get(field, fallback)

        if len(parts) <= col("amount", 7):
            continue

        try:
            booking_date = date.fromisoformat(parts[col("booking_date", 0)])
            operation_date = date.fromisoformat(parts[col("operation_date", 1)])
        except ValueError:
            continue

        operation_type = parts[col("operation_type", 2)]
        title = parts[col("title", 3)].strip('"').strip()
        sender_receiver = parts[col("sender_receiver", 4)].strip('"').strip()
        counterparty_account = parts[col("counterparty_account", 5)].strip("'").strip()
        card_used = parts[col("card_used", 6)].strip() if col("card_used", 6) < len(parts) else ""
        amount_str = parts[col("amount", 7)]

        try:
            amount = _parse_amount(amount_str)
        except Exception:
            continue

        transactions.append(
            CsvTransaction(
                booking_date=booking_date,
                operation_date=operation_date,
                operation_type=operation_type,
                title=title,
                sender_receiver=sender_receiver,
                counterparty_account=counterparty_account,
                card_used=card_used,
                amount=amount,
            )
        )

    metadata = CsvMetadata(
        client_name=client_name,
        account_type=account_type,
        currency=currency,
        account_number=account_number,
    )

    return metadata, transactions
