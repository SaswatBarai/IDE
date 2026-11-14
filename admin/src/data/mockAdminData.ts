import type { Candidate } from '@/types/admin'

export const INITIAL_CANDIDATES: Candidate[] = [
  {
    id: 'CAND-8941',
    name: 'Sarah Jenkins',
    email: 'sarah.jenkins@example.com',
    avatarUrl: null,
    assessmentId: 'ASSESS-101',
    assessmentName: 'Full-Stack Software Engineering Assessment',
    assessmentDuration: '78 mins used (90 mins allowed)',
    submissionTime: 'Nov 14, 2026 at 11:32 AM',
    status: 'Completed',
    score: 92,
    questionsAttempted: 2,
    totalQuestions: 3,
    questions: [
      {
        id: 'Q-101',
        title: 'Two Sum',
        language: 'java',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 10:48 AM',
        timeSpent: '28 mins',
        keystrokesCount: 1420,
        heatmapGenerated: false,
        code: `import java.util.*;

public class Main {
    public static int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int complement = target - nums[i];
            if (map.containsKey(complement)) {
                return new int[] { map.get(complement), i };
            }
            map.put(nums[i], i);
        }
        return new int[] {};
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) {
            nums[i] = sc.nextInt();
        }
        int target = sc.nextInt();
        int[] result = twoSum(nums, target);
        System.out.println(Arrays.toString(result));
    }
}`,
      },
      {
        id: 'Q-102',
        title: 'Reverse String',
        language: 'python',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 11:24 AM',
        timeSpent: '16 mins',
        keystrokesCount: 685,
        heatmapGenerated: false,
        code: `def reverse_words(s: str) -> str:
    # Reverse words in a string while trimming multiple spaces
    words = s.strip().split()
    return " ".join(reversed(words))

if __name__ == "__main__":
    line = input()
    print(reverse_words(line))
`,
      },
      {
        id: 'Q-103',
        title: 'Binary Search',
        language: 'cpp',
        status: 'Not attempted',
        score: '0/10 test cases passed',
        testCasesPassed: 0,
        totalTestCases: 10,
        submittedAt: undefined,
        timeSpent: '0 mins',
        keystrokesCount: 0,
        heatmapGenerated: false,
        code: `// Question: Binary Search (C++)
// Candidate did not attempt this question before the timer elapsed.`,
      },
    ],
  },
  {
    id: 'CAND-8942',
    name: 'Alex Chen',
    email: 'alex.chen@techmail.io',
    avatarUrl: null,
    assessmentId: 'ASSESS-102',
    assessmentName: 'Data Structures & Algorithms Evaluation',
    assessmentDuration: '86 mins used (90 mins allowed)',
    submissionTime: 'Nov 14, 2026 at 09:15 AM',
    status: 'Needs Review',
    score: 80,
    questionsAttempted: 3,
    totalQuestions: 3,
    questions: [
      {
        id: 'Q-201',
        title: 'LRU Cache Implementation',
        language: 'python',
        status: 'Submitted',
        score: '8/10 test cases passed',
        testCasesPassed: 8,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 08:35 AM',
        timeSpent: '35 mins',
        keystrokesCount: 2150,
        heatmapGenerated: false,
        code: `class DLinkedNode:
    def __init__(self, key=0, val=0):
        self.key = key
        self.val = val
        self.prev = None
        self.next = None

class LRUCache:
    def __init__(self, capacity: int):
        self.cache = {}
        self.capacity = capacity
        self.head = DLinkedNode()
        self.tail = DLinkedNode()
        self.head.next = self.tail
        self.tail.prev = self.head

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        node = self.cache[key]
        self._move_to_head(node)
        return node.val

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            node = self.cache[key]
            node.val = value
            self._move_to_head(node)
        else:
            node = DLinkedNode(key, value)
            self.cache[key] = node
            self._add_node(node)
            if len(self.cache) > self.capacity:
                removed = self._pop_tail()
                del self.cache[removed.key]

    def _add_node(self, node):
        node.prev = self.head
        node.next = self.head.next
        self.head.next.prev = node
        self.head.next = node

    def _remove_node(self, node):
        prev = node.prev
        new = node.next
        prev.next = new
        new.prev = prev

    def _move_to_head(self, node):
        self._remove_node(node)
        self._add_node(node)

    def _pop_tail(self):
        res = self.tail.prev
        self._remove_node(res)
        return res
`,
      },
      {
        id: 'Q-202',
        title: 'Merge Intervals',
        language: 'java',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 08:58 AM',
        timeSpent: '23 mins',
        keystrokesCount: 1120,
        heatmapGenerated: false,
        code: `import java.util.*;

public class Main {
    public static int[][] merge(int[][] intervals) {
        if (intervals.length <= 1) return intervals;
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));

        List<int[]> result = new ArrayList<>();
        int[] current = intervals[0];
        result.add(current);

        for (int[] interval : intervals) {
            if (interval[0] <= current[1]) {
                current[1] = Math.max(current[1], interval[1]);
            } else {
                current = interval;
                result.add(current);
            }
        }
        return result.toArray(new int[result.size()][]);
    }
}`,
      },
      {
        id: 'Q-203',
        title: 'Valid Parentheses',
        language: 'javascript',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 09:12 AM',
        timeSpent: '14 mins',
        keystrokesCount: 540,
        heatmapGenerated: false,
        code: `function isValid(s) {
  const stack = []
  const map = { ')': '(', '}': '{', ']': '[' }
  for (const char of s) {
    if (char === '(' || char === '{' || char === '[') {
      stack.push(char)
    } else {
      if (stack.pop() !== map[char]) return false
    }
  }
  return stack.length === 0
}
`,
      },
    ],
  },
  {
    id: 'CAND-8943',
    name: 'Priya Sharma',
    email: 'priya.sharma@devdomain.org',
    avatarUrl: null,
    assessmentId: 'ASSESS-103',
    assessmentName: 'Backend Systems & Concurrency Assessment',
    assessmentDuration: '62 mins used (90 mins allowed)',
    submissionTime: 'Nov 13, 2026 at 04:45 PM',
    status: 'Completed',
    score: 97,
    questionsAttempted: 3,
    totalQuestions: 3,
    questions: [
      {
        id: 'Q-301',
        title: 'Two Sum',
        language: 'python',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 04:02 PM',
        timeSpent: '12 mins',
        keystrokesCount: 590,
        heatmapGenerated: false,
        code: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in seen:
            return [seen[diff], i]
        seen[num] = i
    return []
`,
      },
      {
        id: 'Q-302',
        title: 'Concurrent Task Scheduler',
        language: 'java',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 04:28 PM',
        timeSpent: '26 mins',
        keystrokesCount: 1680,
        heatmapGenerated: false,
        code: `import java.util.concurrent.*;

public class TaskScheduler {
    private final PriorityBlockingQueue<ScheduledTask> queue = new PriorityBlockingQueue<>();
    private final ExecutorService executor = Executors.newFixedThreadPool(4);

    static class ScheduledTask implements Comparable<ScheduledTask> {
        final Runnable command;
        final long executeAt;

        ScheduledTask(Runnable command, long executeAt) {
            this.command = command;
            this.executeAt = executeAt;
        }

        @Override
        public int compareTo(ScheduledTask other) {
            return Long.compare(this.executeAt, other.executeAt);
        }
    }
}`,
      },
      {
        id: 'Q-303',
        title: 'Binary Search',
        language: 'cpp',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 04:42 PM',
        timeSpent: '14 mins',
        keystrokesCount: 740,
        heatmapGenerated: false,
        code: `#include <vector>
#include <iostream>

int search(const std::vector<int>& nums, int target) {
    int left = 0, right = nums.size() - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}
`,
      },
    ],
  },
  {
    id: 'CAND-8944',
    name: 'Marcus Vance',
    email: 'm.vance@codecloud.net',
    avatarUrl: null,
    assessmentId: 'ASSESS-101',
    assessmentName: 'Full-Stack Software Engineering Assessment',
    assessmentDuration: '45 mins used (In Progress)',
    submissionTime: 'In Progress',
    status: 'In Progress',
    score: 45,
    questionsAttempted: 1,
    totalQuestions: 3,
    questions: [
      {
        id: 'Q-401',
        title: 'Two Sum',
        language: 'java',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 14, 2026, 01:10 PM',
        timeSpent: '22 mins',
        keystrokesCount: 910,
        heatmapGenerated: false,
        code: `public class Main {
    public static int[] twoSum(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) return new int[]{i, j};
            }
        }
        return new int[]{};
    }
}`,
      },
      {
        id: 'Q-402',
        title: 'Reverse String',
        language: 'python',
        status: 'In Progress',
        score: '0/10 test cases passed',
        testCasesPassed: 0,
        totalTestCases: 10,
        submittedAt: undefined,
        timeSpent: '15 mins',
        keystrokesCount: 320,
        heatmapGenerated: false,
        code: `# Work in progress
def reverse_words(s):
    pass
`,
      },
      {
        id: 'Q-403',
        title: 'Binary Search',
        language: 'cpp',
        status: 'Not attempted',
        score: '0/10 test cases passed',
        testCasesPassed: 0,
        totalTestCases: 10,
        submittedAt: undefined,
        timeSpent: '0 mins',
        keystrokesCount: 0,
        heatmapGenerated: false,
        code: `// Not attempted yet`,
      },
    ],
  },
  {
    id: 'CAND-8945',
    name: 'Elena Rostova',
    email: 'elena.rostova@engineer.co',
    avatarUrl: null,
    assessmentId: 'ASSESS-102',
    assessmentName: 'Data Structures & Algorithms Evaluation',
    assessmentDuration: '89 mins used (90 mins allowed)',
    submissionTime: 'Nov 13, 2026 at 01:20 PM',
    status: 'Reviewed',
    score: 87,
    questionsAttempted: 3,
    totalQuestions: 3,
    questions: [
      {
        id: 'Q-501',
        title: 'LRU Cache Implementation',
        language: 'cpp',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 12:40 PM',
        timeSpent: '38 mins',
        keystrokesCount: 2240,
        heatmapGenerated: false,
        code: `#include <unordered_map>
#include <list>

class LRUCache {
    int cap;
    std::list<std::pair<int, int>> l;
    std::unordered_map<int, std::list<std::pair<int, int>>::iterator> m;
public:
    LRUCache(int capacity) : cap(capacity) {}
    
    int get(int key) {
        if (m.find(key) == m.end()) return -1;
        l.splice(l.begin(), l, m[key]);
        return m[key]->second;
    }
    
    void put(int key, int value) {
        if (m.find(key) != m.end()) {
            l.splice(l.begin(), l, m[key]);
            m[key]->second = value;
            return;
        }
        if (l.size() == cap) {
            int d_key = l.back().first;
            l.pop_back();
            m.erase(d_key);
        }
        l.emplace_front(key, value);
        m[key] = l.begin();
    }
};`,
      },
      {
        id: 'Q-502',
        title: 'Merge Intervals',
        language: 'python',
        status: 'Submitted',
        score: '8/10 test cases passed',
        testCasesPassed: 8,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 01:05 PM',
        timeSpent: '25 mins',
        keystrokesCount: 1310,
        heatmapGenerated: false,
        code: `def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    merged = []
    for interval in intervals:
        if not merged or merged[-1][1] < interval[0]:
            merged.append(interval)
        else:
            merged[-1][1] = max(merged[-1][1], interval[1])
    return merged
`,
      },
      {
        id: 'Q-503',
        title: 'Valid Parentheses',
        language: 'java',
        status: 'Submitted',
        score: '10/10 test cases passed',
        testCasesPassed: 10,
        totalTestCases: 10,
        submittedAt: 'Nov 13, 2026, 01:18 PM',
        timeSpent: '13 mins',
        keystrokesCount: 620,
        heatmapGenerated: false,
        code: `import java.util.*;

public class Main {
    public static boolean isValid(String s) {
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(') stack.push(')');
            else if (c == '{') stack.push('}');
            else if (c == '[') stack.push(']');
            else if (stack.isEmpty() || stack.pop() != c) return false;
        }
        return stack.isEmpty();
    }
}`,
      },
    ],
  },
]
