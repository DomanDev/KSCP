from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)


KOREA_STANDARD_TIME = timezone(
    timedelta(hours=9)
)


def get_service_today() -> date:
    return datetime.now(
        KOREA_STANDARD_TIME
    ).date()