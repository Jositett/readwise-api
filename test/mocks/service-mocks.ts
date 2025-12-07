import { vi } from 'vitest';

export class ServiceMockFactory {
  static createAuthService() {
    return {
      register: vi.fn(),
      login: vi.fn(),
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
      changePassword: vi.fn(),
      updateProfile: vi.fn(),
      getUserProfile: vi.fn(),
      verifyEmail: vi.fn(),
    };
  }

  static createContentService() {
    return {
      createContent: vi.fn(),
      getContentById: vi.fn(),
      getContentBySlug: vi.fn(),
      updateContent: vi.fn(),
      deleteContent: vi.fn(),
      listContent: vi.fn(),
      searchContent: vi.fn(),
      listChapters: vi.fn(),
      incrementViewCount: vi.fn(),
      incrementDownloadCount: vi.fn(),
    };
  }

  static createFileService() {
    return {
      getPresignedUploadUrl: vi.fn(),
      uploadFile: vi.fn(),
      processFile: vi.fn(),
      getProcessingStatus: vi.fn(),
      getFileMetadata: vi.fn(),
      deleteFile: vi.fn(),
      getDownloadUrl: vi.fn(),
      getUserFiles: vi.fn(),
      validateFile: vi.fn(),
    };
  }

  static createSearchService() {
    return {
      search: vi.fn(),
      searchSuggestions: vi.fn(),
      advancedSearch: vi.fn(),
      indexContent: vi.fn(),
      deleteIndex: vi.fn(),
    };
  }

  static createEmailService() {
    return {
      sendEmailVerification: vi.fn(),
      sendPasswordReset: vi.fn(),
      sendPasswordResetConfirmation: vi.fn(),
    };
  }

  static resetAllMocks(...services: any[]) {
    services.forEach(service => {
      Object.values(service).forEach(method => {
        if (typeof method === 'function' && method.mockReset) {
          method.mockReset();
        }
      });
    });
  }

  static mockImplementation(service: any, methodName: string, implementation: any) {
    if (service[methodName] && typeof service[methodName] === 'function') {
      service[methodName].mockImplementation(implementation);
    }
  }

  static mockResolvedValue(service: any, methodName: string, value: any) {
    if (service[methodName] && typeof service[methodName] === 'function') {
      service[methodName].mockResolvedValue(value);
    }
  }

  static mockRejectedValue(service: any, methodName: string, error: any) {
    if (service[methodName] && typeof service[methodName] === 'function') {
      service[methodName].mockRejectedValue(error);
    }
  }
}

export class MockStateManager {
  private mockStates: Map<string, any> = new Map();
  
  saveMockState(serviceName: string, mock: any) {
    this.mockStates.set(serviceName, {
      callCount: this.getCallCount(mock),
      callHistory: this.getCallHistory(mock),
      mockImplementation: mock.getMockImplementation?.()
    });
  }
  
  restoreMockState(serviceName: string, mock: any) {
    const state = this.mockStates.get(serviceName);
    if (state) {
      // Restore mock state
      mock.mockImplementation?.(state.mockImplementation);
    }
  }
  
  private getCallCount(mock: any): number {
    return mock.mock?.calls?.length || 0;
  }
  
  private getCallHistory(mock: any): any[] {
    return mock.mock?.calls || [];
  }

  clear() {
    this.mockStates.clear();
  }
}

export class MockResolutionMonitor {
  private resolutionLog: Array<{
    service: string;
    resolved: boolean;
    timestamp: Date;
    stack?: string;
  }> = [];
  
  logResolution(service: string, resolved: boolean, stack?: string) {
    this.resolutionLog.push({
      service,
      resolved,
      timestamp: new Date(),
      stack
    });
    
    if (!resolved) {
      console.warn(`[MOCK] Failed to resolve ${service}`);
    }
  }
  
  getResolutionReport(): string[] {
    const unresolved = this.resolutionLog
      .filter(log => !log.resolved)
      .map(log => `Unresolved mock: ${log.service} at ${log.timestamp}`);
    
    return unresolved;
  }

  clear() {
    this.resolutionLog = [];
  }
}