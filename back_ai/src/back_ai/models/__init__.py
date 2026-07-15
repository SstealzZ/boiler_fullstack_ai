"""SQLAlchemy ORM models.

Importing this package (or any model module) registers each model on
``Base.metadata`` so Alembic's ``target_metadata`` sees them. The boilerplate
ships no models by default; add domain models here as the persistence layer
grows.
"""
