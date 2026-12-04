import chromadb
from chromadb.config import Settings

client = chromadb.PersistentClient(
    path="./chroma_db",
    settings=Settings(anonymized_telemetry=False),  # no usage data sent out
)
collection = client.get_or_create_collection("bag_docs")