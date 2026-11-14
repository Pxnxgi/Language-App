for i in {1..40}; do
  echo "=== Starting Iteration $i ==="
  claude --dangerously-skip-permissions -p "
    Read CLAUDE.md, [your-spec-file].md, and PLAN.md.
    1. Find the very first unchecked task (- [ ]) in PLAN.md.
    2. If all tasks are checked off, output 'ALL_TASKS_COMPLETE' and stop.
    3. Implement ONLY that single task, following all linked references.
    4. Run the build, typechecker, or tests to verify your changes compile and work properly. Fix any errors before proceeding.
    5. Mark the task complete (- [x]) in PLAN.md and add a brief note on what was built.
    6. Run git add and git commit with a clear message describing the completed task.
  "
  if grep -q "ALL_TASKS_COMPLETE" PLAN.md 2>/dev/null; then
    echo "Build complete!"
    break
  fi
done