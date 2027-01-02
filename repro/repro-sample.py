"""Prints the busiest path of each thread in a `sample` report."""
import re, sys
threads, current = [], None
for line in open(sys.argv[1], errors="replace"):
    if line.startswith("Total number in stack"): break
    m = re.match(r"^([ +!:|]*)(\d+) (.*)$", line.rstrip())
    if not m: continue
    depth, count, text = len(m.group(1)), int(m.group(2)), m.group(3)
    if re.match(r"Thread_", text):
        current = [text, [(depth, count, text)]]
        threads.append(current)
    elif current: current[1].append((depth, count, text))
for name, rows in threads:
    path, depth = [], -1
    i = 0
    # Follow the first (heaviest) child down
    for d, c, t in rows:
        if d > depth:
            path.append(f"{c} {t[:150]}")
            depth = d
        else: break
    idle = any(x in path[-1] for x in ("__workq_kernreturn", "start_wqthread"))
    if not idle: print(f"## {name}"); print("\n".join("   " + p for p in path[-28:]))
