Act as an expert Browser Extension Developer. Your goal is to implement "Chat Island" exactly as defined in PRD.md.

CONTEXT MANAGEMENT
Read PRD.md to understand the architecture (DPiP, Remote Control pattern, Svelte 5).

Read progress.txt to see which tasks are finished and what the last agent did.

ITERATION RULES
Work on exactly ONE uncompleted task from PRD.md per loop.

Use the React Native Setter bypass for all ChatGPT interactions.

After implementing the code, verify the build.

Append a concise summary of your changes to progress.txt (do not overwrite).

Commit your changes via git.

COMPLETION
When all tasks in PRD.md are finished, output exactly: <promise>COMPLETE</promise>

4. Running the Loop
Once selected in the sidebar, you do not need to include the --prompt-file flag in a manual command if you are using the "Play" button in the UI. The sidebar settings will automatically feed that file into the cascade session for each iteration ``.