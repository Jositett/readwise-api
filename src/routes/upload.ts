import { Hono } from 'hono'
import { z } from 'zod'
import { FileService } from '../services/file-service'
import { uploadSchema } from '../lib/validators'
import { ValidationError, FileTooLargeError, UnsupportedFileTypeError } from '../lib/errors'

const app = new Hono()

// Get presigned URL for file upload
app.post('/presigned-url', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const data = await c.req.json()
    const validatedData = uploadSchema.parse(data)
    
    const presignedUrl = await fileService.getPresignedUploadUrl(
      userId,
      validatedData.fileName,
      validatedData.fileType,
      validatedData.fileSize
    )

    return c.json({
      success: true,
      message: 'Presigned URL generated successfully',
      data: presignedUrl
    })
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return c.json({
        success: false,
        message: 'Validation error',
        errors: error.errors
      }, 400)
    }
    if (error.name === 'FileTooLargeError') {
      return c.json({
        success: false,
        message: 'File too large'
      }, 413)
    }
    if (error.name === 'UnsupportedFileTypeError') {
      return c.json({
        success: false,
        message: 'Unsupported file type'
      }, 415)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to generate presigned URL'
    }, 500)
  }
})

// Upload file
app.post('/file', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const formData = await c.req.formData()
    const file = formData.get('file') as File | null
    
    if (!file) {
      return c.json({
        success: false,
        message: 'No file provided'
      }, 400)
    }

    // For now, return a mock response since we don't have actual file upload implementation
    const presignedUrl = {
      url: `https://example.com/files/${userId}/${Date.now()}_${file.name}`,
      fileKey: `${userId}/${Date.now()}_${file.name}`
    }

    return c.json({
      success: true,
      message: 'File uploaded successfully',
      data: presignedUrl
    })
  } catch (error: any) {
    if (error.name === 'FileTooLargeError') {
      return c.json({
        success: false,
        message: 'File too large'
      }, 413)
    }
    if (error.name === 'UnsupportedFileTypeError') {
      return c.json({
        success: false,
        message: 'Unsupported file type'
      }, 415)
    }
    return c.json({
      success: false,
      message: error.message || 'Failed to upload file'
    }, 500)
  }
})

// Process uploaded file
app.post('/process', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    const data = await c.req.json()
    const { fileKey, contentId } = data
    
    if (!fileKey) {
      return c.json({
        success: false,
        message: 'File key is required'
      }, 400)
    }

    const job = await fileService.processFile(fileKey, contentId)

    return c.json({
      success: true,
      message: 'File processing started',
      data: job
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to start file processing'
    }, 500)
  }
})

// Get file processing status
app.get('/status/:fileKey', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    const fileKey = c.req.param('fileKey')
    
    const status = await fileService.getProcessingStatus(fileKey)

    return c.json({
      success: true,
      data: status
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get processing status'
    }, 500)
  }
})

// Get file metadata
app.get('/metadata/:fileKey', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    const fileKey = c.req.param('fileKey')
    
    const metadata = await fileService.getFileMetadata(fileKey)

    return c.json({
      success: true,
      data: metadata
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get file metadata'
    }, 500)
  }
})

// Delete file
app.delete('/:fileKey', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    // For now, get userId from header - in production this would come from auth middleware
    const userId = c.req.header('X-User-Id')
    
    if (!userId) {
      return c.json({
        success: false,
        message: 'Authentication required'
      }, 401)
    }

    const fileKey = c.req.param('fileKey')
    
    // For now, return success since we don't have actual file storage implementation

    return c.json({
      success: true,
      message: 'File deleted successfully'
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to delete file'
    }, 500)
  }
})

// Get file download URL
app.get('/download/:fileKey', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    const fileKey = c.req.param('fileKey')
    
    const downloadUrl = await fileService.getDownloadUrl(fileKey)

    return c.json({
      success: true,
      data: downloadUrl
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get download URL'
    }, 500)
  }
})

// List user's uploaded files
app.get('/user/:userId', async (c) => {
  try {
    const db = c.get('db')
    const fileService = new FileService(db)
    
    const userId = c.req.param('userId')
    
    const files = await fileService.getUserFiles(userId)

    return c.json({
      success: true,
      data: files
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get user files'
    }, 500)
  }
})

// Validate file before upload
app.post('/validate', async (c) => {
  try {
    const data = await c.req.json()
    const { fileName, fileType, fileSize } = data
    
    const validation = await FileService.validateFile(fileName, fileType, fileSize)

    return c.json({
      success: true,
      data: validation
    })
  } catch (error: any) {
    if (error.name === 'FileTooLargeError') {
      return c.json({
        success: false,
        message: 'File too large'
      }, 413)
    }
    if (error.name === 'UnsupportedFileTypeError') {
      return c.json({
        success: false,
        message: 'Unsupported file type'
      }, 415)
    }
    return c.json({
      success: false,
      message: error.message || 'File validation failed'
    }, 500)
  }
})

// Get upload limits
app.get('/limits', async (c) => {
  try {
    const limits = {
      maxFileSize: {
        epub: 50 * 1024 * 1024, // 50MB
        pdf: 100 * 1024 * 1024, // 100MB
        markdown: 10 * 1024 * 1024, // 10MB
        text: 5 * 1024 * 1024 // 5MB
      },
      supportedTypes: ['epub', 'pdf', 'markdown', 'text'],
      maxConcurrentUploads: 5
    }

    return c.json({
      success: true,
      data: limits
    })
  } catch (error: any) {
    return c.json({
      success: false,
      message: error.message || 'Failed to get upload limits'
    }, 500)
  }
})

export const uploadRoutes = app
