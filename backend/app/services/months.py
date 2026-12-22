from datetime import date

from app.services.errors import ServiceError


def parse_month(month: str) -> tuple[int, int]:
    try:
        year_value, month_value = month.split("-")
        year, month_number = int(year_value), int(month_value)
        if not 1 <= year <= 9998 or not 1 <= month_number <= 12:
            raise ValueError
    except ValueError as error:
        raise ServiceError(422, "Month must use the YYYY-MM format.") from error
    return year, month_number


def get_month_date_range(year: int, month: int) -> tuple[date, date]:
    start_date = date(year, month, 1)
    if month == 12:
        next_month = date(year + 1, 1, 1)
    else:
        next_month = date(year, month + 1, 1)
    return start_date, date.fromordinal(next_month.toordinal() - 1)
