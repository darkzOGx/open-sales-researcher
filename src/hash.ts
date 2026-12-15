import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

// Event and review keys must match existing SQLite records in either runtime.
export const sha256Hex = (text: string) => bytesToHex(sha256(utf8ToBytes(text)))
