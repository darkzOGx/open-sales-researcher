import { describe, expect, it } from 'vitest'
import { parseDomains } from '../src/import.js'

describe('target selection', () => {
  it('selects the website column and ignores every unrelated link', () => {
    expect(
      parseDomains(
        '\uFEFFCompany,Website,Notes\n"One, Inc.",www.one.dev,other.dev\nTwo,,other.dev\nThree,ONE.dev,other.dev\nFour,four.dev,ignore.dev',
        ['four.dev'],
      ),
    ).toEqual({
      added: ['one.dev'],
      duplicates: ['one.dev', 'four.dev'],
      invalid: ['(blank)'],
    })
  })
  it('does not research miscellaneous links from unlabeled tables', () => {
    expect(() => parseDomains('Name,Notes\nAcme,elsewhere.dev')).toThrow(/website/)
  })
  it('allows plain domain lists with or without a header', () => {
    expect(parseDomains('one.dev,two.dev\nthree.dev').added).toEqual(['one.dev', 'two.dev', 'three.dev'])
    expect(parseDomains('Website\nhttps://one.dev/test\nftp://two.dev').invalid).toEqual([
      'ftp://two.dev',
    ])
  })
  it('rejects oversized and malformed input before starting work', () => {
    expect(() => parseDomains('a'.repeat(512001))).toThrow(/500 KB/)
    expect(() => parseDomains('"never closes')).toThrow(/CSV/)
  })
})
