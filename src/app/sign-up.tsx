import { useEffect, useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { UnionPicker } from '@/components/auth/union-picker';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MAX_NAME_LENGTH, nameError } from '@/lib/account-rules';
import { studentSignIn } from '@/lib/student-sign-in';
import { emailMatchesUnion, fetchStudentUnions, type StudentUnion } from '@/lib/student-unions';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = Partial<Record<'firstName' | 'lastName' | 'union' | 'email', string>>;

function validate(firstName: string, lastName: string, union: StudentUnion | null, email: string): FieldErrors {
  const errors: FieldErrors = {};
  const firstProblem = nameError(firstName, 'first name');
  if (firstProblem) errors.firstName = firstProblem;
  const lastProblem = nameError(lastName, 'last name');
  if (lastProblem) errors.lastName = lastProblem;
  if (!union) errors.union = 'Select your student union.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.';
  else if (union && !emailMatchesUnion(email, union)) errors.email = 'Use your student email for this student union.';
  return errors;
}

// Sign Up (draft-2 signup/Receiver Sign Up.png): name, student union and student email, nothing else. No password,
// code or email; signing up again with the same email signs into the same account. Needs internet. Once signed
// in, the root layout's guard moves the user to Home.
export default function SignUpScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [unionId, setUnionId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [unions, setUnions] = useState<StudentUnion[] | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchStudentUnions().then((list) => {
      if (!cancelled && list) setUnions(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Retried from Sign Up when the first load failed (offline)
  async function loadUnions(): Promise<StudentUnion[] | null> {
    const list = await fetchStudentUnions();
    if (list) setUnions(list);
    else setError("Couldn't load the student unions. Check your connection and try again.");
    return list;
  }

  async function handleSignUp() {
    setError(null);
    const list = unions ?? (await loadUnions());
    if (!list) return;

    const normalizedEmail = email.trim().toLowerCase();
    const union = list.find((u) => u.id === unionId) ?? null;
    const errors = validate(firstName, lastName, union, normalizedEmail);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !union) return;

    setLoading(true);
    const failure = await studentSignIn({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      unionId: union.id,
      email: normalizedEmail,
    });
    setLoading(false);
    if (failure) setError(failure);
  }

  return (
    <AuthScreen title="Sign Up" bubble="Share what you can, take what you need. Let's get you signed up" error={error}>
      <TextField
        label="First name"
        value={firstName}
        onChangeText={setFirstName}
        error={fieldErrors.firstName}
        autoComplete="given-name"
        textContentType="givenName"
        maxLength={MAX_NAME_LENGTH}
      />
      <TextField
        label="Last name"
        value={lastName}
        onChangeText={setLastName}
        error={fieldErrors.lastName}
        autoComplete="family-name"
        textContentType="familyName"
        maxLength={MAX_NAME_LENGTH}
      />
      <UnionPicker
        unions={unions}
        value={unionId}
        onChange={(id) => {
          setUnionId(id);
          setFieldErrors((e) => ({ ...e, union: undefined }));
        }}
        error={fieldErrors.union}
      />
      <TextField
        label="Student email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        onSubmitEditing={handleSignUp}
      />
      <Button title="Sign Up" loading={loading} onPress={handleSignUp} />
    </AuthScreen>
  );
}
