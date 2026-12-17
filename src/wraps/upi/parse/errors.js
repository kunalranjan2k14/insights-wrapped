export class PasswordNeeded extends Error {
  constructor(wrong) {
    super(wrong ? 'Wrong password' : 'Password needed');
    this.wrong = wrong;
  }
}

export class UnsupportedFile extends Error {}
