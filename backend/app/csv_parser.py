"""Parser for bank CSV exports.

Supports:
- mBank exports (Windows-1250, semicolon-delimited, metadata preamble)
- Bank Millennium exports (quoted, comma-delimited, debit/credit columns)
"""

import csv
from collections.abc import Iterable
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


def _decode_csv_bytes(raw_bytes: bytes) -> str:
    # Millennium exports are usually UTF-8 (sometimes with BOM), while mBank
    # exports are often Windows-1250.
    for encoding in ("utf-8-sig", "windows-1250"):
        try:
            return raw_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def _first_non_empty(lines: Iterable[str]) -> str:
    for line in lines:
        stripped = line.strip()
        if stripped:
            return stripped
    return ""


def _parse_millennium_csv(text: str) -> tuple[CsvMetadata, list[CsvTransaction]]:
    reader = csv.DictReader(text.splitlines(), delimiter=",", quotechar='"')
    transactions: list[CsvTransaction] = []

    account_number = ""
    currency = ""

    for row in reader:
        account_number = account_number or (row.get("Numer rachunku/karty") or "").strip()
        row_currency = (row.get("Waluta") or "").strip()
        if not currency and row_currency:
            currency = row_currency

        booking_raw = (row.get("Data rozliczenia") or "").strip()
        operation_raw = (row.get("Data transakcji") or "").strip()
        if not booking_raw or not operation_raw:
            continue

        try:
            booking_date = date.fromisoformat(booking_raw)
            operation_date = date.fromisoformat(operation_raw)
        except ValueError:
            continue

        debit_raw = (row.get("Obciążenia") or "").strip()
        credit_raw = (row.get("Uznania") or "").strip()
        if not debit_raw and not credit_raw:
            continue

        try:
            if debit_raw:
                amount = _parse_amount(debit_raw)
                if amount > 0:
                    amount = -amount
            else:
                amount = _parse_amount(credit_raw)
                if amount < 0:
                    amount = -amount
        except Exception:
            continue

        transactions.append(
            CsvTransaction(
                booking_date=booking_date,
                operation_date=operation_date,
                operation_type=(row.get("Rodzaj transakcji") or "").strip(),
                title=(row.get("Opis") or "").strip(),
                sender_receiver=(row.get("Odbiorca/Zleceniodawca") or "").strip(),
                counterparty_account=(row.get("Na konto/Z konta") or "").strip(),
                card_used="",
                amount=amount,
            )
        )

    metadata = CsvMetadata(
        client_name="",
        account_type="Bank Millennium",
        currency=currency or "PLN",
        account_number=account_number,
    )
    return metadata, transactions


def _parse_mbank_csv(text: str) -> tuple[CsvMetadata, list[CsvTransaction]]:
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


def parse_mbank_csv(raw_bytes: bytes) -> tuple[CsvMetadata, list[CsvTransaction]]:
    text = _decode_csv_bytes(raw_bytes)
    first_line = _first_non_empty(text.splitlines())

    if first_line.startswith('"Numer rachunku/karty"'):
        return _parse_millennium_csv(text)
    return _parse_mbank_csv(text)
