#!/bin/bash
# Load test for deployment-status-service to trigger HPA scaling
# Usage: ./load-test.sh [host] [requests]

HOST="${1:-http://localhost:8080}"
REQUESTS="${2:-300}"
CONCURRENCY=50

echo "Load testing $HOST/api/v1/status/active"
echo "Total requests: $REQUESTS  Concurrency: $CONCURRENCY"
echo ""

start_time=$(date +%s)

# Fire $CONCURRENCY requests at a time, repeat until $REQUESTS total
count=0
while [ $count -lt $REQUESTS ]; do
    batch=$CONCURRENCY
    remaining=$((REQUESTS - count))
    if [ $remaining -lt $batch ]; then
        batch=$remaining
    fi
    for i in $(seq 1 $batch); do
        curl -s -o /dev/null -w "" "$HOST/api/v1/status/active" &
        curl -s -o /dev/null -w "" "$HOST/api/v1/status/summary" &
    done
    wait
    count=$((count + batch))
    echo "Sent $count / $REQUESTS requests..."
done

end_time=$(date +%s)
elapsed=$((end_time - start_time))
echo ""
echo "Done. $REQUESTS requests in ${elapsed}s"
echo ""
echo "Check pod scaling (run in another terminal):"
echo "  kubectl get pods -n releasepilot -w"
echo "  kubectl get hpa -n releasepilot"
