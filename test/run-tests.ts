#!/usr/bin/env bun

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

interface TestResult {
  name: string;
  passed: boolean;
  duration: number;
  error?: string;
}

class TestRunner {
  private results: TestResult[] = [];
  private startTime: number = 0;

  async run() {
    console.log('🚀 Starting Cloudflare Native Services Test Suite\n');
    
    this.startTime = Date.now();

    // Check if dependencies are installed
    if (!existsSync('./node_modules')) {
      console.log('📦 Installing dependencies...');
      await this.runCommand('bun', ['install']);
    }

    // Run individual test suites
    const testSuites = [
      { name: 'Error Tracking Service', file: 'test/error-tracking.test.ts' },
      { name: 'D1 File Storage Service', file: 'test/d1-file-storage.test.ts' },
      { name: 'Job Queue Service', file: 'test/job-queue.test.ts' },
      { name: 'Cloudflare Native Integration', file: 'test/cloudflare-native-integration.test.ts' },
    ];

    for (const suite of testSuites) {
      console.log(`\n📋 Running ${suite.name}...`);
      const result = await this.runTestSuite(suite.name, suite.file);
      this.results.push(result);
      
      if (result.passed) {
        console.log(`✅ ${suite.name}: PASSED (${result.duration}ms)`);
      } else {
        console.log(`❌ ${suite.name}: FAILED (${result.duration}ms)`);
        if (result.error) {
          console.log(`   Error: ${result.error}`);
        }
      }
    }

    // Run all tests together
    console.log('\n🔄 Running full test suite...');
    const fullResult = await this.runFullTestSuite();
    this.results.push(fullResult);

    // Generate report
    this.generateReport();

    // Exit with appropriate code
    const failedTests = this.results.filter(r => !r.passed);
    process.exit(failedTests.length > 0 ? 1 : 0);
  }

  private async runTestSuite(name: string, file: string): Promise<TestResult> {
    const startTime = Date.now();
    
    try {
      const result = await this.runCommand('bun', ['test', file, '--reporter=verbose']);
      
      const duration = Date.now() - startTime;
      
      // Check if test passed by looking at output
      const passed = result.includes('✓') || result.includes('PASS');
      
      return {
        name,
        passed,
        duration,
        error: passed ? undefined : 'Test suite failed',
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        name,
        passed: false,
        duration,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async runFullTestSuite(): Promise<TestResult> {
    const startTime = Date.now();
    
    try {
      const result = await this.runCommand('bun', ['test', 'test/*.test.ts', '--reporter=verbose']);
      
      const duration = Date.now() - startTime;
      
      // Check if test passed by looking at output
      const passed = result.includes('✓') || result.includes('PASS');
      
      return {
        name: 'Full Test Suite',
        passed,
        duration,
        error: passed ? undefined : 'Full test suite failed',
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        name: 'Full Test Suite',
        passed: false,
        duration,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async runCommand(command: string, args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        stdio: 'pipe',
        shell: true,
      });

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Command failed with code ${code}: ${stderr}`));
        }
      });

      child.on('error', (error) => {
        reject(error);
      });
    });
  }

  private generateReport() {
    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.passed).length;
    const failedTests = totalTests - passedTests;
    const totalTime = Date.now() - this.startTime;

    console.log('\n' + '='.repeat(60));
    console.log('📊 TEST REPORT');
    console.log('='.repeat(60));
    console.log(`Total Test Suites: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${failedTests}`);
    console.log(`Total Time: ${totalTime}ms`);
    console.log('\n');

    // Detailed results
    console.log('📋 DETAILED RESULTS:');
    this.results.forEach(result => {
      const status = result.passed ? '✅ PASSED' : '❌ FAILED';
      console.log(`  ${status} - ${result.name} (${result.duration}ms)`);
      if (result.error) {
        console.log(`    Error: ${result.error}`);
      }
    });

    // Performance summary
    const avgDuration = this.results.reduce((sum, r) => sum + r.duration, 0) / totalTests;
    const slowestTest = this.results.reduce((slowest, current) => 
      current.duration > (slowest?.duration || 0) ? current : slowest
    );

    console.log('\n⚡ PERFORMANCE SUMMARY:');
    console.log(`  Average Duration: ${avgDuration.toFixed(2)}ms`);
    console.log(`  Slowest Test: ${slowestTest?.name} (${slowestTest?.duration}ms)`);

    // Recommendations
    if (failedTests > 0) {
      console.log('\n💡 RECOMMENDATIONS:');
      console.log('  - Check the failed test output above for specific errors');
      console.log('  - Run individual test suites for more detailed error messages');
      console.log('  - Review service implementations for potential issues');
    }

    if (avgDuration > 5000) {
      console.log('\n⚠️  PERFORMANCE WARNING:');
      console.log('  - Average test duration is high, consider optimizing tests');
      console.log('  - Check for potential bottlenecks in service implementations');
    }

    console.log('\n' + '='.repeat(60));
  }
}

// Run the test suite
const runner = new TestRunner();
runner.run().catch(error => {
  console.error('Test runner failed:', error);
  process.exit(1);
});