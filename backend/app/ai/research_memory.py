"""Remember recent research for a few hours, so trying again costs no search credits.

Kept in this process only: a restart forgets it, and nothing is written to the database.
Entries hold a topic and public web text, never who asked.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from collections.abc import Hashable

MAX_ENTRIES = 64
_entries: OrderedDict[Hashable, tuple[float, object]] = OrderedDict()
_lock = threading.Lock()


def recall(key: Hashable) -> object | None:
    with _lock:
        entry = _entries.get(key)
        if entry is None:
            return None
        if entry[0] <= time.monotonic():
            del _entries[key]
            return None
        _entries.move_to_end(key)
        return entry[1]


def remember(key: Hashable, value: object, *, seconds: float) -> None:
    with _lock:
        _entries[key] = (time.monotonic() + seconds, value)
        _entries.move_to_end(key)
        while len(_entries) > MAX_ENTRIES:
            _entries.popitem(last=False)


def forget_all() -> None:
    with _lock:
        _entries.clear()
