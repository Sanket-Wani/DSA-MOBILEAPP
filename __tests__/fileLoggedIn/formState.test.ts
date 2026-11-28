import {
  createdMessage,
  deletedMessage,
  displayFileId,
  emptyBankRow,
  formFromRecord,
  missingFields,
  missingMessage,
  newFormState,
  toPayload,
  updatedMessage,
} from '@/features/fileLoggedIn/formState';
import { FileRecordSchema } from '@/api/files';

import { BANKS, FIRMS, PRODUCTS, SALES, makeFile } from '../helpers/fakeBackend';

const master = { products: PRODUCTS, salesMembers: SALES, banks: BANKS, firms: FIRMS };

describe('newFormState', () => {
  it('defaults to the first product, firm, sales member and bank, with today as the date', () => {
    const f = newFormState(master, new Date(2026, 0, 4));
    expect(f).toMatchObject({
      productId: '1',
      firmId: '1',
      salesMemberId: '1',
      loginDate: '04/01/2026',
      status: 'WIP (Work in Progress)',
    });
    expect(f.banks).toEqual([{ bank_id: '1', bank_manager_name: '', sanction_loan_amount: '0' }]);
  });
  it('copes with empty master data', () => {
    const f = newFormState({ products: [], salesMembers: [], banks: [], firms: [] });
    expect(f.productId).toBe('');
    expect(f.firmId).toBe('1');
  });
});

describe('missingFields', () => {
  it('lists every required field with the web wording', () => {
    const f = { ...newFormState(master), productId: '', salesMemberId: '' };
    expect(missingMessage(missingFields(f))).toBe(
      'Please fill in required fields: Company Name, Client Name, Product, Sales Member, Code, Bank Manager Name',
    );
  });
  it('numbers the banks when there are several', () => {
    const base = newFormState(master);
    const f = {
      ...base,
      companyName: 'A',
      clientName: 'B',
      code: 'C',
      banks: [
        { ...base.banks[0]!, bank_manager_name: 'M' },
        { ...emptyBankRow(master), bank_id: '' },
      ],
    };
    expect(missingFields(f)).toEqual(['Bank 2 selection', 'Bank 2 Manager Name']);
  });
  it('is empty when valid', () => {
    const base = newFormState(master);
    const f = {
      ...base,
      companyName: 'A',
      clientName: 'B',
      code: 'C',
      banks: [{ ...base.banks[0]!, bank_manager_name: 'M' }],
    };
    expect(missingFields(f)).toEqual([]);
  });
});

describe('toPayload', () => {
  it('trims, upper-cases GSTN and converts ids and amounts to numbers', () => {
    const base = newFormState(master);
    const p = toPayload({
      ...base,
      companyName: '  Acme ',
      clientName: ' Raj ',
      gstNo: ' 27abcde1234f1z5 ',
      code: ' K1 ',
      source: ' web ',
      banks: [{ bank_id: '2', bank_manager_name: ' Mgr ', sanction_loan_amount: '' }],
    });
    expect(p).toEqual({
      company_name: 'Acme',
      gst_no: '27ABCDE1234F1Z5',
      client_name: 'Raj',
      client_email: '',
      client_phone: '',
      product_id: 1,
      firm_id: 1,
      sales_member_id: 1,
      code: 'K1',
      source: 'web',
      status: 'WIP (Work in Progress)',
      banks: [{ bank_id: 2, bank_manager_name: 'Mgr', sanction_loan_amount: 0 }],
    });
  });
});

describe('formFromRecord', () => {
  const parse = (over = {}) => FileRecordSchema.parse(makeFile(7, over));

  it('keeps hidden fields so a full-replace update does not wipe them', () => {
    const f = formFromRecord(parse({ client_phone: '98200', status: 'Query' }), master);
    expect(f).toMatchObject({
      clientEmail: 'client7@example.test',
      clientPhone: '98200',
      status: 'Query',
      companyName: 'Demo Company 7',
    });
    expect(f.banks[0]).toEqual({
      bank_id: '1',
      bank_manager_name: 'Manager 7',
      sanction_loan_amount: '500000',
    });
  });
  it('shows an unregistered GSTN as blank', () => {
    expect(formFromRecord(parse({ gst_no: 'URP' }), master).gstNo).toBe('');
  });
  it('builds one bank row from the single-bank columns when there is no banks array', () => {
    const f = formFromRecord(parse({ banks: null, bank_name: 'icici bank', bank_id: 99 }), master);
    expect(f.banks).toHaveLength(1);
    expect(f.banks[0]?.bank_id).toBe('2'); // matched by name
  });
});

describe('messages and ids', () => {
  it('uses the web wording', () => {
    expect(createdMessage(['A'])).toBe('File "A" created successfully.');
    expect(createdMessage(['A', 'B'])).toBe('Successfully created 2 individual file records: A, B');
    expect(updatedMessage('A')).toBe('File "A" updated successfully.');
    expect(deletedMessage('A')).toBe('File "A" deleted successfully.');
  });
  it('removes hyphens from the id', () => {
    expect(displayFileId('26-HL-0001')).toBe('26HL0001');
  });
});
