import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/deliveryValidation.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
const { validateDeliveryAddress, validateDeliveryPhone } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('delivery phone accepts supported phone formats and trims whitespace', () => {
  for (const phone of ['05550000000', '+90 (555) 000-00-00', ' 1234567 ']) {
    assert.equal(validateDeliveryPhone(phone), '')
  }
})

test('delivery phone rejects invalid characters and invalid digit counts', () => {
  for (const phone of ['', 'abcdefg', '123456', '1234567890123456', '1234567' + '-'.repeat(24)]) {
    assert.notEqual(validateDeliveryPhone(phone), '')
  }
})

test('delivery address requires non-whitespace text within the API limit', () => {
  assert.notEqual(validateDeliveryAddress('  \n\t '), '')
  assert.notEqual(validateDeliveryAddress('a'.repeat(501)), '')
  assert.equal(validateDeliveryAddress('  Deneme Sokak No 1  '), '')
  assert.equal(validateDeliveryAddress('a'.repeat(500)), '')
})
