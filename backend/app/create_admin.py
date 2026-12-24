"""Создаёт администратора или меняет ему пароль: python -m app.create_admin

Через сайт первого администратора создать нельзя: иначе им мог бы стать любой.
"""

import asyncio
import getpass
import sys

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import get_engine, new_session
from app.core.security import hash_password
from app.models import User
from app.schemas.api import AdminUserIn

FIELD_ERRORS = {
    "email": "Проверьте адрес почты.",
    "full_name": "Имя должно быть не короче 2 символов.",
    "password": "Пароль должен быть не короче 8 символов.",
}


async def save_admin(data: AdminUserIn) -> str:
    try:
        async with new_session() as session:
            user = await session.scalar(select(User).where(User.email == data.email))
            if user and user.role != "admin":
                return "Эта почта занята преподавателем или студентом. Укажите другую."
            password_hash = await hash_password(data.password)
            if user:
                user.password_hash = password_hash
                user.full_name = data.full_name
                user.is_active = True
                message = "Готово: пароль администратора изменён."
            else:
                session.add(
                    User(**data.model_dump(exclude={"password"}), password_hash=password_hash)
                )
                message = "Готово: администратор создан. Войдите на сайте с этой почтой и паролем."
            await session.commit()
            return message
    finally:
        await get_engine().dispose()


def main() -> int:
    print("Администратор UstodAI. Если такой уже есть, у него изменится пароль.\n")
    email = input("Почта: ")
    full_name = input("Имя и фамилия: ")
    password = getpass.getpass("Пароль (при вводе не виден): ")
    if password != getpass.getpass("Пароль ещё раз: "):
        print("\nПароли не совпали. Запустите ещё раз.")
        return 1
    try:
        data = AdminUserIn(email=email, full_name=full_name, password=password, role="admin")
    except ValidationError as error:
        # Сам текст ошибки не печатаем: в нём есть введённый пароль
        for item in error.errors():
            print("\n" + FIELD_ERRORS[str(item["loc"][0])])
        return 1
    try:
        print("\n" + asyncio.run(save_admin(data)))
    except (SQLAlchemyError, OSError) as error:
        reason = getattr(error, "orig", error)
        print(f"\nНе получилось записать в базу: {reason}")
        print("Проверьте, что MySQL включён, пароль в backend/.env верный, а таблицы созданы.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
