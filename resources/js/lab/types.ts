export type OutputKind = 'info' | 'success' | 'error';

export interface LabCondition {
    id: string;
    label: string;
    initial: boolean;
}

export interface ConditionValue {
    condition_id: string;
    value: boolean;
}

export interface LabGoal {
    id: string;
    title: string;
    description: string;
    hint: string;
    command: string;
}

export interface LabCommand {
    inputs: string[];
    output: string;
    kind: OutputKind;
    when: ConditionValue[];
    effects: ConditionValue[];
    completes: string[];
    invalidates: string[];
}

export interface LabDefinition {
    id: string;
    title: string;
    summary: string;
    category_id: string;
    lesson_id: string | null;
    difficulty: 'pemula' | 'menengah' | 'lanjutan';
    duration: number;
    published: boolean;
    initial_message: string;
    success_message: string;
    conditions: LabCondition[];
    goals: LabGoal[];
    commands: LabCommand[];
    success_when: ConditionValue[];
}

export interface LabBoot extends LabDefinition {
    lessonId: string | null;
    lessonTitle: string | null;
    lessonUrl: string | null;
    backUrl: string;
}
