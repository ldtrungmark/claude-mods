import { expect, test } from 'claude-code/testing'
import { cleanSlug, looksLikeCorrection } from './register'

test('Vietnamese corrections are caught, questions are not', async () => {
  expect(looksLikeCorrection('đừng dùng pip nữa, dùng uv'), 'đừng').toBe(true)
  expect(looksLikeCorrection('sai rồi, phải là CARGO_TARGET_DIR chung'), 'sai rồi').toBe(true)
  expect(looksLikeCorrection('dùng uv thay vì pip'), 'thay vì').toBe(true)
  expect(looksLikeCorrection('cậu chạy test được không?'), 'a yes/no question').toBe(false)
  expect(looksLikeCorrection("don't use pip"), 'English still works').toBe(true)
  expect(cleanSlug('', 'Luôn dùng uv thay cho pip.'), 'Vietnamese slug').toBe('luon-dung-uv-thay-cho-pip')
})
