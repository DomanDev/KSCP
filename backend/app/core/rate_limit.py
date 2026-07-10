# app/core/rate_limit.py
from slowapi import Limiter
from slowapi.util import get_remote_address

# 여기서 IP 기반 리미터를 한 번만 생성합니다.
limiter = Limiter(key_func=get_remote_address)