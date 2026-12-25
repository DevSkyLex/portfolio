import {
  keepsSubject,
  replySubject,
} from '@internal/contact-web-feature-admin/lib/utils/reply-subject/reply-subject.utils';

describe('replySubject', () => {
  it('answers the subject of the message', () => {
    expect(replySubject('Un projet à construire')).toBe('Re: Un projet à construire');
  });
});

describe('keepsSubject', () => {
  it('ignores the prefix of the answers, in every spelling', () => {
    expect(keepsSubject('Re: Un projet à construire', 'Un projet à construire')).toBe(true);
    expect(keepsSubject('RE : re: Un projet à construire ', 'Un projet à construire')).toBe(true);
    expect(keepsSubject('Un projet à construire', 'Un projet à construire')).toBe(true);
  });

  it('tells another subject apart', () => {
    expect(keepsSubject('Re: Notre rendez-vous', 'Un projet à construire')).toBe(false);
    expect(keepsSubject('Reprise du site', 'prise du site')).toBe(false);
  });
});
