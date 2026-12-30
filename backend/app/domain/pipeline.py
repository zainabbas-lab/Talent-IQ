TRANSITIONS = {
    "new": {"screening", "shortlisted", "withdrawn"},
    "screening": {"shortlisted", "withdrawn"},
    "shortlisted": {"interview", "withdrawn"},
    "interview": {"hired", "withdrawn"},
    "hired": set(),
    "withdrawn": set(),
}
