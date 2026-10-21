# Selftest solution — reads N then the numbers, prints the sum.
import sys

data = sys.stdin.read().split()
n = int(data[0]) if data else 0
nums = data[1:n+1]
print(sum(int(x) for x in nums))
