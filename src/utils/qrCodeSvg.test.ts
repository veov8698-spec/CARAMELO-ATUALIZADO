import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrMatrix } from './qrCodeSvg';

test('generateQrMatrix cria matriz QR quadrada valida com padroes localizadores ISO-18004', () => {
  const urls = [
    'http://192.168.3.172:3000/',
    'https://caramelorun.com.br/',
  ];

  for (const url of urls) {
    const matrix = generateQrMatrix(url);
    assert.ok(matrix.length >= 25 && matrix.length % 4 === 1, `tamanho QR invalido: ${matrix.length}`);
    for (const row of matrix) {
      assert.equal(row.length, matrix.length, 'matriz QR deve ser quadrada');
    }
    // Canto superior esquerdo do finder 7x7 deve estar preenchido (0,0)=true e centro (3,3)=true e separador (7,0)=false
    assert.equal(matrix[0][0], true);
    assert.equal(matrix[3][3], true);
    assert.equal(matrix[7][0], false);
    // Canto superior direito e inferior esquerdo finder 7x7
    const n = matrix.length;
    assert.equal(matrix[0][n - 1], true);
    assert.equal(matrix[3][n - 4], true);
    assert.equal(matrix[n - 1][0], true);
    assert.equal(matrix[n - 4][3], true);
  }
});
