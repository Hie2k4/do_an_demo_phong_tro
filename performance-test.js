const http = require('http');

// Configuration
const BASE_URL = 'http://localhost:3001';
const TEST_DURATION = 5000; // 5 seconds

// Mock authentication token (you'll need to update this with a real token)
const TOKEN = 'test-token';

const tests = [
  {
    name: 'Dashboard ToaNha',
    url: '/api/toa-nha?page=1&limit=10',
    method: 'GET',
  },
  {
    name: 'Dashboard KhachThue',
    url: '/api/khach-thue?page=1&limit=100',
    method: 'GET',
  },
  {
    name: 'Dashboard Phong',
    url: '/api/phong?page=1&limit=10',
    method: 'GET',
  },
  {
    name: 'Dashboard HopDong',
    url: '/api/hop-dong?page=1&limit=10',
    method: 'GET',
  },
];

async function makeRequest(url) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url, BASE_URL);
    const startTime = Date.now();
    
    const req = http.request(urlObj, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        const duration = Date.now() - startTime;
        resolve({
          statusCode: res.statusCode,
          duration,
          success: res.statusCode === 200 || res.statusCode === 401,
        });
      });
    });

    req.on('error', (err) => {
      const duration = Date.now() - startTime;
      reject({
        statusCode: 0,
        duration,
        error: err.message,
      });
    });

    req.end();
  });
}

async function runTests() {
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║       Performance Test Results       ║');
  console.log('╚════════════════════════════════════════╝\n');

  const results = {};

  for (const test of tests) {
    console.log(`Testing: ${test.name}`);
    console.log(`URL: ${test.url}`);
    
    const durations = [];
    const errors = [];

    // Make 5 requests per endpoint
    for (let i = 0; i < 5; i++) {
      try {
        const result = await makeRequest(test.url);
        durations.push(result.duration);
        console.log(`  Request ${i + 1}: ${result.duration}ms`);
      } catch (error) {
        errors.push(error);
        console.log(`  Request ${i + 1}: ERROR - ${error.error}`);
      }
    }

    if (durations.length > 0) {
      const avg = durations.reduce((a, b) => a + b) / durations.length;
      const min = Math.min(...durations);
      const max = Math.max(...durations);
      
      results[test.name] = {
        average: Math.round(avg),
        min,
        max,
        total: durations.length,
        errors: errors.length,
      };

      console.log(`\n  Summary:`);
      console.log(`    Average: ${Math.round(avg)}ms`);
      console.log(`    Min: ${min}ms`);
      console.log(`    Max: ${max}ms`);
      console.log(`    Success Rate: ${((durations.length / 5) * 100).toFixed(0)}%`);
    }

    console.log('\n' + '─'.repeat(40) + '\n');
  }

  // Print summary
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║           Summary Report             ║');
  console.log('╚════════════════════════════════════════╝\n');

  Object.entries(results).forEach(([name, data]) => {
    console.log(`${name}:`);
    console.log(`  Average Response Time: ${data.average}ms`);
    console.log(`  Success Rate: ${((data.total / 5) * 100).toFixed(0)}%`);
    console.log(`  Range: ${data.min}ms - ${data.max}ms\n`);
  });

  process.exit(0);
}

// Wait for server to be ready
setTimeout(runTests, 2000);
