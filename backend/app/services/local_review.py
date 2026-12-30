import re


def mentions(text, skills):
    """Return source excerpts for literal mentions, never inferred proficiency."""
    evidence = {}
    for skill in skills:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?![\w+#])"
        for match in re.finditer(pattern, text, re.I):
            left = max(text.rfind("\n", 0, match.start()) + 1, match.start() - 90)
            if re.search(r"\b(no|not|without|never|lack(?:s|ing)?)\b", text[left:match.start()], re.I):
                continue
            evidence[skill] = text[left:match.end()+110].split("\n")[0].strip()
            break
    return evidence
