export interface DocumentTemplate { label: string; title: string; content: string; preview: string[] }

export const templates: DocumentTemplate[] = [
  { label: "Blank", title: "Untitled document", content: "<p></p>", preview: [] },
  { label: "Meeting notes", title: "Meeting notes", content: "<h1>Meeting notes</h1><p><strong>Date:</strong> </p><p><strong>Attendees:</strong> </p><h2>Agenda</h2><ul><li><p>Topic</p></li></ul><h2>Discussion</h2><p>Add notes here.</p><h2>Action items</h2><ul><li><p>Next step and owner</p></li></ul>", preview: ["Meeting notes", "Date / Attendees", "Agenda", "Discussion"] },
  { label: "Project brief", title: "Project brief", content: "<h1>Project brief</h1><h2>Overview</h2><p>Describe the project and its purpose.</p><h2>Goals</h2><ul><li><p>Goal</p></li></ul><h2>Scope</h2><p>What will be included?</p><h2>Timeline</h2><p>Add key dates.</p>", preview: ["Project brief", "Overview", "Goals", "Timeline"] },
  { label: "To-do list", title: "To-do list", content: '<h1>To-do list</h1><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Add a task</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Add another task</p></div></li></ul>', preview: ["To-do list", "☐ Add a task", "☐ Add another task"] },
  { label: "Weekly status", title: "Weekly status", content: "<h1>Weekly status</h1><p><strong>Week of:</strong> </p><h2>Highlights</h2><ul><li><p>What went well?</p></li></ul><h2>Next steps</h2><ul><li><p>What comes next?</p></li></ul><h2>Blockers</h2><p>List anything needing attention.</p>", preview: ["Weekly status", "Week of", "Highlights", "Next steps"] },
];
