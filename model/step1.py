import time
import ollama

question = "Was ist eine Grippeimpfung? Antworte in 2 Sätzen."

start = time.time()
response = ollama.chat(
    model="gemma4:12b",                                  # which model to use
    messages=[{"role": "user", "content": question}],    # the conversation so far
    think=False,                                         # no hidden reasoning = faster
    options={"temperature": 0.2},                        # low = precise and consistent
)

print(response.message.content)                        # the model's answer
print(f"\nTime: {time.time() - start:.1f} s")