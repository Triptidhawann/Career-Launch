/**
 * Validated Concept Catalogs and Fallback Question Bank for Skill Assessments.
 * Used when the live Groq provider is unavailable or fails schema validation.
 * Every fallback question is clearly flagged with questionSource: 'validated_bank'.
 */

export const SKILL_CONCEPT_CATALOG = {
  react: [
    'Components and JSX',
    'Props and State',
    'Hooks',
    'useEffect and Lifecycle',
    'Context API and State Management',
    'Performance Optimization',
  ],
  javascript: [
    'Scope and Closures',
    'Execution Context and Event Loop',
    'Prototypes and this Binding',
    'Promises and Async/Await',
    'Array Methods and Immutability',
    'DOM and Event Delegation',
  ],
  typescript: [
    'Type Annotations and Inference',
    'Interfaces vs Type Aliases',
    'Union Types and Narrowing',
    'Generics and Constraints',
    'Utility Types',
    'Async and React Typing',
  ],
  html: [
    'Document Structure and Semantics',
    'Forms and Validation',
    'Accessibility and ARIA',
    'Media and Void Elements',
    'SEO and Metadata',
  ],
  css: [
    'Box Model and Specificity',
    'Flexbox Layout',
    'CSS Grid Layout',
    'Responsive Design and Media Queries',
    'Positioning and Stacking Context',
  ],
  nextjs: [
    'App Router and File Conventions',
    'Server vs Client Components',
    'Data Fetching and Caching',
    'Rendering Strategies (SSR, SSG, ISR)',
    'Route Handlers and Middleware',
  ],
  'state-management': [
    'Local vs Derived State',
    'Context API Patterns',
    'Reducers and Flux Architecture',
    'Server State vs Client State',
    'Re-render Optimization',
  ],
  'api-integration': [
    'HTTP Methods and Status Codes',
    'Fetch API and Error Handling',
    'Request Cancellation and Race Conditions',
    'Authentication Headers and Tokens',
    'Pagination and Caching',
  ],
  'browser-fundamentals': [
    'Critical Rendering Path',
    'DOM, CSSOM, and Layout',
    'Event Loop and Microtasks',
    'Browser Storage (Cookies, localStorage)',
    'CORS and Same-Origin Policy',
  ],
  'web-performance': [
    'Core Web Vitals (LCP, INP, CLS)',
    'Code Splitting and Lazy Loading',
    'Asset Optimization',
    'Caching Headers',
    'Rendering Bottlenecks',
  ],
  testing: [
    'Unit Testing Fundamentals',
    'Component Testing (React Testing Library)',
    'Mocking and Stubbing',
    'Async Testing',
    'End-to-End Testing Strategy',
  ],
  'git-github': [
    'Staging, Commits, and History',
    'Branching and Merging',
    'Rebasing vs Merging',
    'Resolving Merge Conflicts',
    'Pull Requests and Code Review',
  ],
  nodejs: [
    'Event Loop and Non-Blocking I/O',
    'Modules (ESM vs CommonJS)',
    'Streams and Buffers',
    'Async Error Handling',
    'Process and Environment Management',
  ],
  express: [
    'Middleware Pipeline',
    'Routing and Request Validation',
    'Error Handling Middleware',
    'Authentication and Security Headers',
    'REST API Structure',
  ],
  python: [
    'Data Types and Mutability',
    'Comprehensions and Generators',
    'Functions, Closures, and Decorators',
    'Object-Oriented Python',
    'Error Handling and Context Managers',
  ],
}

export function getConceptCatalogForSkill(skillId, skillName) {
  const key = String(skillId || '').toLowerCase()
  if (SKILL_CONCEPT_CATALOG[key]) {
    return SKILL_CONCEPT_CATALOG[key]
  }
  return [
    `${skillName} Core Fundamentals`,
    `${skillName} Practical Patterns`,
    `${skillName} Debugging & Edge Cases`,
    `${skillName} Architecture & Best Practices`,
    `${skillName} Performance & Testing`,
  ]
}

const VALIDATED_QUESTIONS = {
  react: [
    {
      questionId: 'val-react-1',
      skill: 'React',
      concept: 'Components and JSX',
      difficulty: 'beginner',
      questionType: 'mcq',
      prompt: 'Why must a React component return a single root element (or Fragment) in JSX?',
      codeSnippet: '',
      codeLanguage: 'jsx',
      options: [
        'JSX compiles to React.createElement / jsx() calls, and a JavaScript function can only return one expression value',
        'Browsers reject HTML templates that have sibling tags at the top level',
        'React state hooks cannot attach to components with multiple DOM nodes',
        'CSS Flexbox requires every component to wrap children in a <div>',
      ],
      correctOptionIndex: 0,
      expectedAnswer:
        'JSX compiles into JavaScript function calls returning a single React element object; Fragments (<>...</>) group siblings without adding extra DOM nodes.',
      explanation:
        'Each JSX element compiles to a function call returning one React element object. A JavaScript function cannot return two separate values without wrapping them in a parent element or Fragment.',
      evaluationCriteria: ['Mentions JSX compiles to function calls / single return value'],
      weight: 1,
    },
    {
      questionId: 'val-react-2',
      skill: 'React',
      concept: 'Props and State',
      difficulty: 'beginner',
      questionType: 'predict_output',
      prompt: 'What is logged to the console and rendered after clicking the button once?',
      codeSnippet: `function Counter() {
  const [count, setCount] = React.useState(0);

  function handleClick() {
    setCount(count + 1);
    setCount(count + 1);
    console.log('after setCount:', count);
  }

  return <button onClick={handleClick}>{count}</button>;
}`,
      codeLanguage: 'jsx',
      options: [
        'Logs "after setCount: 0" and renders 1',
        'Logs "after setCount: 2" and renders 2',
        'Logs "after setCount: 0" and renders 2',
        'Logs "after setCount: 1" and renders 2',
      ],
      correctOptionIndex: 0,
      expectedAnswer:
        'Logs "after setCount: 0" and renders 1 because state updates are queued for the next render and both calls read the same snapshot count = 0.',
      explanation:
        'State variables remain constant within a single render snapshot. Calling setCount(count + 1) twice passes 0 + 1 twice; use functional updates setCount(c => c + 1) to increment twice.',
      evaluationCriteria: ['Identifies stale render snapshot and batched state updates'],
      weight: 1.5,
    },
    {
      questionId: 'val-react-3',
      skill: 'React',
      concept: 'Hooks',
      difficulty: 'intermediate',
      questionType: 'identify_bug',
      prompt: 'Identify the bug in this component and explain why React prohibits it.',
      codeSnippet: `function UserBadge({ isLoggedIn }) {
  if (!isLoggedIn) {
    return <span>Guest</span>;
  }

  const [role, setRole] = React.useState('member');
  return <span>{role}</span>;
}`,
      codeLanguage: 'jsx',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'useState is called conditionally after an early return, violating the Rules of Hooks. React relies on hooks being called in the exact same order on every render to map state slots.',
      explanation:
        'React tracks hook state by call index across renders. Returning early before useState changes the hook call order when isLoggedIn flips, causing state mismatches or runtime errors.',
      evaluationCriteria: [
        'Identifies conditional hook call / early return before useState',
        'Explains React relies on consistent hook call order across renders',
      ],
      weight: 1.5,
    },
    {
      questionId: 'val-react-4',
      skill: 'React',
      concept: 'useEffect and Lifecycle',
      difficulty: 'intermediate',
      questionType: 'code_scenario',
      prompt:
        'A search input fires a fetch inside useEffect whenever `query` changes. Rapid typing sometimes shows stale results from an earlier slower request. How do you fix this cleanly inside useEffect?',
      codeSnippet: `useEffect(() => {
  fetch('/api/search?q=' + encodeURIComponent(query))
    .then((r) => r.json())
    .then((data) => setResults(data));
}, [query]);`,
      codeLanguage: 'jsx',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'Return a cleanup function from useEffect using AbortController (controller.abort()) and/or a boolean ignore flag so stale in-flight responses are aborted or ignored before calling setResults.',
      explanation:
        'Effect cleanup runs before the next effect execution and on unmount. Passing an AbortController signal cancels superseded requests, and checking !ignore prevents out-of-order state updates.',
      evaluationCriteria: [
        'Uses useEffect cleanup function',
        'Mentions AbortController or an ignore/cancelled flag to prevent race conditions',
      ],
      weight: 1.5,
    },
    {
      questionId: 'val-react-5',
      skill: 'React',
      concept: 'Context API and State Management',
      difficulty: 'advanced',
      questionType: 'short_answer',
      prompt:
        'Why can putting a frequently changing object (e.g. `{ user, theme, setTheme }`) directly into a single Context.Provider cause performance problems across consumers, and how would you mitigate it?',
      codeSnippet: '',
      codeLanguage: 'jsx',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'Passing a new object literal on every parent render changes the Context value reference, forcing every consumer calling useContext to re-render even if the slice it uses did not change. Mitigate by memoizing the value with useMemo, splitting read state and dispatch/update functions into separate contexts, or splitting domains.',
      explanation:
        'Context uses Object.is comparison on the value prop. A fresh object literal every render triggers all consumers. Splitting state vs dispatch contexts and memoizing values avoids unnecessary consumer re-renders.',
      evaluationCriteria: [
        'Explains reference inequality / every consumer re-renders on value change',
        'Suggests useMemo or splitting contexts (state vs dispatch / separate domains)',
      ],
      weight: 2,
    },
    {
      questionId: 'val-react-6',
      skill: 'React',
      concept: 'Performance Optimization',
      difficulty: 'advanced',
      questionType: 'identify_bug',
      prompt: 'ExpensiveChart is wrapped in React.memo, yet it still re-renders whenever Parent updates `count`. Why, and how do you fix it?',
      codeSnippet: `const ExpensiveChart = React.memo(function ExpensiveChart({ data, onPointClick }) {
  return <svg onClick={() => onPointClick(data[0])} />;
});

function Parent({ data }) {
  const [count, setCount] = React.useState(0);
  const handlePointClick = (pt) => console.log(pt);

  return (
    <>
      <button onClick={() => setCount(c => c + 1)}>{count}</button>
      <ExpensiveChart data={data} onPointClick={handlePointClick} />
    </>
  );
}`,
      codeLanguage: 'jsx',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'handlePointClick is recreated as a new function reference on every Parent render, breaking React.memo shallow prop equality. Wrapping handlePointClick in useCallback keeps its reference stable.',
      explanation:
        'React.memo performs a shallow comparison of props. Because handlePointClick is re-allocated on every render, Object.is(prevProps.onPointClick, nextProps.onPointClick) is false unless stabilized with useCallback.',
      evaluationCriteria: [
        'Identifies new function reference created on each render breaking React.memo',
        'Recommends useCallback to stabilize the callback prop',
      ],
      weight: 2,
    },
  ],
  javascript: [
    {
      questionId: 'val-js-1',
      skill: 'JavaScript',
      concept: 'Scope and Closures',
      difficulty: 'beginner',
      questionType: 'predict_output',
      prompt: 'What does this code print to the console?',
      codeSnippet: `for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}`,
      codeLanguage: 'javascript',
      options: ['0, 1, 2', '3, 3, 3', '0, 0, 0', 'undefined, undefined, undefined'],
      correctOptionIndex: 1,
      expectedAnswer: '3, 3, 3 because var is function-scoped and all callbacks close over the same i binding after the loop finishes.',
      explanation:
        'var creates a single shared binding across loop iterations. By the time setTimeout callbacks run, the loop has finished and i is 3. Using let creates a fresh block-scoped binding per iteration.',
      evaluationCriteria: ['Identifies 3, 3, 3 and shared var binding'],
      weight: 1,
    },
    {
      questionId: 'val-js-2',
      skill: 'JavaScript',
      concept: 'Execution Context and Event Loop',
      difficulty: 'intermediate',
      questionType: 'predict_output',
      prompt: 'In what order do the console logs execute?',
      codeSnippet: `console.log('A');
setTimeout(() => console.log('B'), 0);
Promise.resolve().then(() => console.log('C'));
console.log('D');`,
      codeLanguage: 'javascript',
      options: ['A, B, C, D', 'A, D, B, C', 'A, D, C, B', 'A, C, D, B'],
      correctOptionIndex: 2,
      expectedAnswer: 'A, D, C, B because synchronous code runs first, then the microtask queue (Promise.then), then macrotasks (setTimeout).',
      explanation:
        'After the call stack clears (A, D), the event loop drains all queued microtasks (Promise callbacks -> C) before picking the next macrotask (setTimeout -> B).',
      evaluationCriteria: ['Microtasks run before macrotasks after synchronous stack'],
      weight: 1.5,
    },
    {
      questionId: 'val-js-3',
      skill: 'JavaScript',
      concept: 'Promises and Async/Await',
      difficulty: 'intermediate',
      questionType: 'identify_bug',
      prompt: 'Why does `getTotals` execute slower than necessary, and how can you fix it?',
      codeSnippet: `async function getTotals() {
  const users = await fetch('/api/users').then(r => r.json());
  const orders = await fetch('/api/orders').then(r => r.json());
  return { users, orders };
}`,
      codeLanguage: 'javascript',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'The two independent requests run sequentially because of consecutive await statements. Use Promise.all([fetch(...), fetch(...)]) to run them concurrently.',
      explanation:
        'Awaiting the first fetch blocks the second fetch from even starting until the first resolves. Promise.all runs independent async operations in parallel.',
      evaluationCriteria: ['Identifies sequential awaits', 'Uses Promise.all for concurrency'],
      weight: 1.5,
    },
    {
      questionId: 'val-js-4',
      skill: 'JavaScript',
      concept: 'Prototypes and this Binding',
      difficulty: 'advanced',
      questionType: 'short_answer',
      prompt:
        'Explain why passing `user.greet` directly as a callback (`setTimeout(user.greet, 100)`) loses the `this` context when `greet` is a regular method, and give two ways to preserve it.',
      codeSnippet: '',
      codeLanguage: 'javascript',
      options: [],
      correctOptionIndex: null,
      expectedAnswer:
        'Passing user.greet passes only the function reference detached from user, so when invoked without a receiver object, this defaults to undefined (strict mode) or globalThis. Preserve it with .bind(user), an arrow wrapper () => user.greet(), or defining greet as an arrow method capturing lexical context.',
      explanation:
        'In JavaScript, regular function `this` depends on the call site. Passing a method reference detaches the receiver; .bind() or an arrow wrapper restores it.',
      evaluationCriteria: [
        'Explains call-site binding / detached method reference',
        'Provides two valid fixes (.bind, arrow wrapper)',
      ],
      weight: 2,
    },
    {
      questionId: 'val-js-5',
      skill: 'JavaScript',
      concept: 'Array Methods and Immutability',
      difficulty: 'beginner',
      questionType: 'mcq',
      prompt: 'Which array method mutates the original array in place rather than returning a new array?',
      codeSnippet: '',
      codeLanguage: 'javascript',
      options: ['map()', 'filter()', 'sort()', 'slice()'],
      correctOptionIndex: 2,
      expectedAnswer: 'sort() mutates the array in place (and returns the same reference); map, filter, and slice return new arrays.',
      explanation:
        'Array.prototype.sort() sorts elements in place, which is a common source of bugs in React state unless copied first (e.g. [...arr].sort() or toSorted()).',
      evaluationCriteria: ['Selects sort()'],
      weight: 1,
    },
  ],
}

/**
 * Selects up to `count` calibrated validated questions for a skill as a fallback.
 */
export function selectValidatedFallbackQuestions({
  skillId,
  skillName,
  familiarity = 'basics',
  count = 5,
}) {
  const key = String(skillId || '').toLowerCase()
  const pool = VALIDATED_QUESTIONS[key]
  if (pool && pool.length >= 4) {
    const ordered = [...pool]
    if (familiarity === 'advanced') {
      ordered.sort((a, b) => {
        const rank = { advanced: 0, intermediate: 1, beginner: 2 }
        return (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1)
      })
    } else if (familiarity === 'beginner') {
      ordered.sort((a, b) => {
        const rank = { beginner: 0, intermediate: 1, advanced: 2 }
        return (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1)
      })
    }
    return ordered.slice(0, Math.min(count, ordered.length))
  }

  // Generic concept-aligned validated questions for any taxonomy or custom skill
  const concepts = getConceptCatalogForSkill(skillId, skillName)
  const level = familiarity === 'advanced' ? 'advanced' : familiarity === 'beginner' ? 'beginner' : 'intermediate'

  return [
    {
      questionId: `val-${key}-1`,
      skill: skillName,
      concept: concepts[0],
      difficulty: 'beginner',
      questionType: 'short_answer',
      prompt: `In your own words, explain the core purpose of ${concepts[0]} in ${skillName} and give one practical use case.`,
      codeSnippet: '',
      codeLanguage: 'text',
      options: [],
      correctOptionIndex: null,
      expectedAnswer: `A clear explanation of ${concepts[0]} in ${skillName}, including why it matters and a concrete real-world usage scenario.`,
      explanation: `${concepts[0]} forms the foundation for writing reliable ${skillName} code and answering fundamental interview questions.`,
      evaluationCriteria: [
        `Accurately defines ${concepts[0]} in ${skillName}`,
        'Provides a valid practical example or use case',
      ],
      weight: 1,
    },
    {
      questionId: `val-${key}-2`,
      skill: skillName,
      concept: concepts[1] || concepts[0],
      difficulty: level,
      questionType: 'short_answer',
      prompt: `Describe a common mistake developers make when working with ${concepts[1] || concepts[0]} in ${skillName}, and how to avoid or debug it.`,
      codeSnippet: '',
      codeLanguage: 'text',
      options: [],
      correctOptionIndex: null,
      expectedAnswer: `Identifies a concrete pitfall related to ${concepts[1] || concepts[0]} in ${skillName}, its consequence, and the recommended fix or best practice.`,
      explanation: `Recognizing common failure modes in ${concepts[1] || concepts[0]} demonstrates practical engineering experience beyond syntax memorization.`,
      evaluationCriteria: [
        `Identifies a realistic pitfall in ${skillName}`,
        'Explains how to prevent or fix the issue',
      ],
      weight: 1.5,
    },
    {
      questionId: `val-${key}-3`,
      skill: skillName,
      concept: concepts[2] || concepts[0],
      difficulty: 'intermediate',
      questionType: 'code_scenario',
      prompt: `Suppose a production feature built with ${skillName} behaves unpredictably under edge-case inputs related to ${concepts[2] || concepts[0]}. Walk through how you would diagnose and fix it.`,
      codeSnippet: '',
      codeLanguage: 'text',
      options: [],
      correctOptionIndex: null,
      expectedAnswer: `Outlines a structured debugging strategy (reproducing with minimal inputs, inspecting state/logs, fixing root cause, and adding regression tests) tailored to ${skillName}.`,
      explanation: `Systematic root-cause debugging and edge-case validation are essential in technical interviews and production engineering.`,
      evaluationCriteria: [
        'Describes reproducible isolation/inspection steps',
        'Proposes a sound fix and verification step',
      ],
      weight: 1.5,
    },
    {
      questionId: `val-${key}-4`,
      skill: skillName,
      concept: concepts[3] || concepts[0],
      difficulty: familiarity === 'beginner' ? 'intermediate' : 'advanced',
      questionType: 'short_answer',
      prompt: `When designing a scalable module using ${skillName} (${concepts[3] || concepts[0]}), what trade-offs do you consider between simplicity, maintainability, and performance?`,
      codeSnippet: '',
      codeLanguage: 'text',
      options: [],
      correctOptionIndex: null,
      expectedAnswer: `Compares concrete architectural trade-offs in ${skillName}, explaining when simpler patterns suffice versus when optimization or abstraction is justified.`,
      explanation: `Interviewers evaluate engineering judgment by whether candidates can weigh trade-offs rather than blindly applying complex patterns.`,
      evaluationCriteria: [
        'Articulates concrete trade-offs in maintainability vs complexity/performance',
        `Connects reasoning to ${skillName} idioms`,
      ],
      weight: 2,
    },
  ]
}
