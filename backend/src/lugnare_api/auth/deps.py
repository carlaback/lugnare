"""FastAPI-beroenden för inloggning och CSRF."""

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status

from ..config import Settings, get_settings
from ..db import auth_tx
from ..security.csrf import CSRF_HEADER, SAFE_METHODS, csrf_token_valid
from .sessions import CurrentSession, load_session

SettingsDep = Annotated[Settings, Depends(get_settings)]


async def current_session(request: Request, settings: SettingsDep) -> CurrentSession:
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Inte inloggad.")
    async with auth_tx() as db:
        session = await load_session(db, settings, token)
    if session is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sessionen har gått ut.")
    if request.method not in SAFE_METHODS and not csrf_token_valid(
        settings.secret_key.get_secret_value(), str(session.session_id), request.headers.get(CSRF_HEADER)
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ogiltig CSRF-token.")
    return session


Authed = Annotated[CurrentSession, Depends(current_session)]
