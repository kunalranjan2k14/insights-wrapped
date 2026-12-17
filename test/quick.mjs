import { fromLines, fromTable } from '../src/wraps/upi/parse/common.js';
import { parseCsv } from '../src/wraps/upi/parse/csv.js';
import { computeStats } from '../src/wraps/upi/stats.js';
import { sampleTransactions } from '../src/wraps/upi/sample.js';
import { merchantOf } from '../src/wraps/upi/merchant.js';

const csv = `Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/03/26,UPI-SWIGGY-swiggy@ybl-YESB0YBLUPI-606012345678-PAYMENT,0000606012345678,01/03/26,452.00,,12548.00
01/03/26,UPI-RAGHU TEA STALL-q123456@ybl-YESB0YBLUPI-606012345679-UPI,0000606012345679,01/03/26,15.00,,12533.00
02/03/26,NEFT CR-ACME TECH-SALARY,N123,02/03/26,,"85,000.00","97,533.00"
03/03/26,UPI-ZOMATO LTD-zomato@hdfcbank-HDFC0000001-606012345680-PAY,0000606012345680,03/03/26,"1,210.50",,"96,322.50"`;
console.log(fromTable(parseCsv(csv)));

const lines = [
  'Txn Date  Value Date  Description  Ref No./Cheque No.  Debit  Credit  Balance',
  '1 Mar 2026  1 Mar 2026  TO TRANSFER-UPI/DR/606012345678/SWIGGY/YESB/swiggy@ybl/Payment  TRANSFER TO 4897  452.00   12,548.00',
  '2 Mar 2026  2 Mar 2026  BY TRANSFER-NEFT*ACME TECH*SALARY  TRANSFER FROM 1234   85,000.00  97,548.00',
  '3 Mar 2026  3 Mar 2026  TO TRANSFER-UPI/DR/606012345680/RAMESH',
  'TEA STALL/KKBK/q99@ybl/UPI  15.00   97,533.00',
];
console.log(fromLines(lines));
const pp = [
  'Date  Transaction Details  Type  Amount',
  'Dec 05, 2025  Paid to Swiggy  DEBIT  ₹452',
  '10:32 pm  Transaction ID T2512052232',
  'Dec 06, 2025  Received from Priya S  CREDIT  ₹1,200',
  '11:05 am',
  'Dec 07, 2025  Paid to Raghu Tea Stall  DEBIT  ₹15',
  '01:15 am',
];
console.log(fromLines(pp));
const s = computeStats(sampleTransactions());
console.log(JSON.stringify({ ...s, biggest: s.biggest.name, smallest: undefined }, null, 1).slice(0, 2500));
for (const n of [
  'UPI/DR/412345678901/SRI SAI DARSHINI/ICIC/q1@ybl/UPI',
  'POS 412345XXXXXX1234 DMART AVENUE',
  'UPI-RAJESH KUMAR-rajesh.k@okaxis-UTIB0001-123456789012-NA',
  'ATM WDL 12345 BANGALORE',
])
  console.log(n, '->', merchantOf(n));
