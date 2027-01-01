import os

from lookout_database import migrate

migrate(os.environ["DATABASE_URL"])
