export interface GoldenQuestion {
  question: string;
  filename: string;
  heading: string;
}

export const GOLDEN_QUESTIONS: Record<string, GoldenQuestion[]> = {
  'northwind-health': [
    {
      question: 'What has to happen within the first hour for suspected sepsis?',
      filename: 'sepsis-protocol.pdf',
      heading: '4. Hour-1 Bundle',
    },
    {
      question: 'Which antibiotic do we give a septic patient who is allergic to penicillin?',
      filename: 'sepsis-protocol.pdf',
      heading: '5. Antibiotic Selection',
    },
    {
      question: 'When does a septic patient need to move to intensive care?',
      filename: 'sepsis-protocol.pdf',
      heading: '6. Escalation and Critical Care Review',
    },
    {
      question: 'What dose of apixaban for an 85-year-old weighing 55 kg with AF?',
      filename: 'anticoagulation-formulary.md',
      heading: 'Apixaban dosing',
    },
    {
      question: 'How often should INR be checked on warfarin?',
      filename: 'anticoagulation-formulary.md',
      heading: 'Warfarin monitoring',
    },
    {
      question: 'What reverses a factor Xa inhibitor in a major bleed?',
      filename: 'anticoagulation-formulary.md',
      heading: 'Reversal agents',
    },
    {
      question: 'How long before an operation do we stop blood thinners?',
      filename: 'anticoagulation-formulary.md',
      heading: 'Perioperative interruption',
    },
    {
      question: 'Is alcohol rub enough after caring for a C. diff patient?',
      filename: 'hand-hygiene-policy.md',
      heading: 'Method',
    },
    {
      question: 'Can nurses wear rings or false nails on the ward?',
      filename: 'hand-hygiene-policy.md',
      heading: 'Nails, jewellery and gloves',
    },
    {
      question: 'How is hand hygiene compliance audited?',
      filename: 'hand-hygiene-policy.md',
      heading: 'Monitoring and compliance',
    },
  ],
  'harbor-vale': [
    {
      question: 'When is an invoice due?',
      filename: 'master-services-agreement.pdf',
      heading: '3. Fees and Payment',
    },
    {
      question: 'How much notice stops the agreement from renewing?',
      filename: 'master-services-agreement.pdf',
      heading: '4. Term and Termination',
    },
    {
      question: 'Is there a cap on damages?',
      filename: 'master-services-agreement.pdf',
      heading: '7. Limitation of Liability',
    },
    {
      question: 'Which courts handle disputes under the MSA?',
      filename: 'master-services-agreement.pdf',
      heading: '9. Governing Law and Disputes',
    },
    {
      question: 'How fast must the provider tell us about a data breach?',
      filename: 'master-services-agreement.pdf',
      heading: '6. Data Protection',
    },
    {
      question: 'Who has to confirm they received a litigation hold notice?',
      filename: 'litigation-hold-procedure.md',
      heading: 'Custodians and acknowledgment',
    },
    {
      question: 'When can a litigation hold be lifted?',
      filename: 'litigation-hold-procedure.md',
      heading: 'Releasing a hold',
    },
    {
      question: 'Can I paste client documents into ChatGPT?',
      filename: 'data-protection-policy.md',
      heading: 'Use of AI tools',
    },
    {
      question: 'Do laptops need to be encrypted?',
      filename: 'data-protection-policy.md',
      heading: 'Encryption and devices',
    },
    {
      question: 'How long do we keep client files after a matter closes?',
      filename: 'data-protection-policy.md',
      heading: 'Retention',
    },
  ],
};
