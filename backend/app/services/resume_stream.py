"""A private event queue per authenticated upload. Workers outlive the connection."""
import json
from concurrent.futures import ThreadPoolExecutor
from queue import Empty, Queue

from fastapi.responses import StreamingResponse

from app.services.resume_queue import process_resume_task


workers = ThreadPoolExecutor(max_workers=1, thread_name_prefix="resume-live")


def stream_batch(ids: list[str]) -> StreamingResponse:
    events = Queue()

    def run(task_id):
        try:
            process_resume_task(task_id, events.put)
        finally:
            events.put(None)

    for task_id in ids:
        workers.submit(run, task_id)

    def lines():
        yield json.dumps({"ids": ids}) + "\n"
        remaining = len(ids)
        while remaining:
            try:
                event = events.get(timeout=10)
            except Empty:
                yield "\n"
                continue
            if event is None:
                remaining -= 1
            else:
                yield json.dumps(event) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson",
                             headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})
