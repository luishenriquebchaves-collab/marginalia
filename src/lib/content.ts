import type { Book, Lesson } from './content-schema'
import type { Dictionary } from './text'
import dictionaryJson from '../../content/a1-dictionary.json'

const files = import.meta.glob<Book>('../../content/books/*.json', { eager: true, import: 'default' })
export const books: Book[] = Object.values(files)
export const dictionary = dictionaryJson as Dictionary

export interface LessonRef {
  book: Book
  lesson: Lesson
  index: number
}
export const allLessons: LessonRef[] = books.flatMap((book) =>
  book.lessons.map((lesson, index) => ({ book, lesson, index })),
)
export const findLesson = (id: string) => allLessons.find((l) => l.lesson.id === id)
