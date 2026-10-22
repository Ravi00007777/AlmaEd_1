// AI general classes are off unless AI_CLASSES_ENABLED=true (server-side env).
export const aiClassesEnabled = () => process.env.AI_CLASSES_ENABLED === 'true';
