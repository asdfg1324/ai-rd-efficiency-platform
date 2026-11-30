import {
  assertTransition,
  canTransition,
  isTerminal,
  labelOfStatus,
  normalizeLanguage,
  TASK_STATUSES,
  TASK_TYPES,
} from './task-state';

describe('任务状态机（FR-03：不可逆）', () => {
  it('允许 PENDING → RUNNING', () => {
    expect(canTransition('PENDING', 'RUNNING')).toBe(true);
  });

  it('允许 RUNNING → SUCCESS / FAILED', () => {
    expect(canTransition('RUNNING', 'SUCCESS')).toBe(true);
    expect(canTransition('RUNNING', 'FAILED')).toBe(true);
  });

  it('禁止跳过 RUNNING 直接出终态', () => {
    expect(canTransition('PENDING', 'SUCCESS')).toBe(false);
    expect(canTransition('PENDING', 'FAILED')).toBe(false);
  });

  it('终态不可回退也不可互相转换', () => {
    expect(canTransition('SUCCESS', 'FAILED')).toBe(false);
    expect(canTransition('FAILED', 'SUCCESS')).toBe(false);
    expect(canTransition('SUCCESS', 'RUNNING')).toBe(false);
    expect(canTransition('FAILED', 'PENDING')).toBe(false);
  });

  it('非法流转抛错并带上起止状态', () => {
    expect(() => assertTransition('SUCCESS', 'RUNNING')).toThrow('非法状态流转：SUCCESS → RUNNING');
    expect(() => assertTransition('PENDING', 'RUNNING')).not.toThrow();
  });

  it('终态判定只包含 SUCCESS / FAILED', () => {
    expect(isTerminal('SUCCESS')).toBe(true);
    expect(isTerminal('FAILED')).toBe(true);
    expect(isTerminal('PENDING')).toBe(false);
    expect(isTerminal('RUNNING')).toBe(false);
  });

  it('状态与任务类型枚举与规格一致', () => {
    expect(TASK_STATUSES).toEqual(['PENDING', 'RUNNING', 'SUCCESS', 'FAILED']);
    expect(TASK_TYPES).toEqual(['CODE_REVIEW', 'UNIT_TEST', 'BUG_SCAN']);
  });
});

describe('语言归一化与展示文案', () => {
  it('常见别名归一到 js / ts / vue', () => {
    expect(normalizeLanguage('JavaScript')).toBe('js');
    expect(normalizeLanguage('tsx')).toBe('ts');
    expect(normalizeLanguage('Vue3')).toBe('vue');
  });

  it('无法识别返回 null，交由上层报 4001', () => {
    expect(normalizeLanguage('python')).toBeNull();
    expect(normalizeLanguage('')).toBeNull();
  });

  it('状态中文文案完整', () => {
    expect(labelOfStatus('PENDING')).toBe('待执行');
    expect(labelOfStatus('RUNNING')).toBe('执行中');
    expect(labelOfStatus('SUCCESS')).toBe('成功');
    expect(labelOfStatus('FAILED')).toBe('失败');
  });
});
