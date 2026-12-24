"""Собирает все маршруты API в один роутер."""

from fastapi import APIRouter

from app.api.routes import auth, courses, health, materials, stats, tests, works

api_router = APIRouter(prefix="/api/v1")
for module in (health, auth, courses, materials, tests, works, stats):
    api_router.include_router(module.router)
