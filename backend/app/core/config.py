from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../.env", extra="ignore")

    database_url: str = "postgresql+psycopg://alphalab:alphalab_dev_pw@localhost:5432/alphalab"
    postgres_host: str = "localhost"
    postgres_db: str = "alphalab"

    upstox_api_key: str = ""
    upstox_api_secret: str = ""
    upstox_redirect_uri: str = ""


settings = Settings()
