const splitTeachers = value => (value || '').split(/[,;\n]+/).map(name => name.trim()).filter(Boolean);
const teacherKey = name => name.normalize('NFC').toLocaleLowerCase('ru').replace(/[.\s]+/g, '');

export function lessonTeacherOptions(lessons) {
  const options = new Map();
  for (const lesson of lessons) {
    for (const name of splitTeachers(lesson.teacher)) {
      const key = teacherKey(name);
      if (!options.has(key) || name.endsWith('.')) options.set(key, name.replace(/\s+/g, ' '));
    }
  }
  return [...options.values()].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function includesLessonTeacher(teacher, selection) {
  return !selection || splitTeachers(teacher).some(name => teacherKey(name) === teacherKey(selection));
}
