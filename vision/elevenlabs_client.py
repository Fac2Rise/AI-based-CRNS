from pathlib import Path

from dotenv import load_dotenv

# Load the project-root .env into the process environment before importing the SDK.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from elevenlabs.client import ElevenLabs

elevenlabs_client = ElevenLabs()
