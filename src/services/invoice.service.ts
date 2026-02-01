import PDFDocument from 'pdfkit';
import { PrismaClient } from '@prisma/client';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

const prisma = new PrismaClient();

// Email transporter configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

// Generate unique invoice number
export const generateInvoiceNumber = async (): Promise<string> => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  // Get the count of invoices for this month
  const count = await prisma.invoice.count({
    where: {
      invoiceNumber: {
        startsWith: `INV-${year}${month}`,
      },
    },
  });

  const sequence = String(count + 1).padStart(4, '0');
  return `INV-${year}${month}-${sequence}`;
};

// Generate PDF invoice
export const generateInvoicePDF = async (invoiceId: string): Promise<Buffer> => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        order: {
          include: {
            customer: true,
            items: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        info: {
          Title: `Invoice ${invoice.invoiceNumber}`,
          Author: 'Parts Business Finder',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Invoice content
      doc.font('Helvetica-Bold').fontSize(24).text('INVOICE', 50, 50);
      doc.font('Helvetica').fontSize(12).text(`Invoice Number: ${invoice.invoiceNumber}`, 50, 90);
      doc.text(`Date: ${invoice.createdAt.toLocaleDateString()}`, 50, 110);
      doc.text(`Due Date: ${invoice.dueDate ? invoice.dueDate.toLocaleDateString() : 'Due upon receipt'}`, 50, 130);

      // Company info (top right)
      doc.font('Helvetica-Bold').fontSize(14).text('Parts Business Finder', 350, 50);
      doc.font('Helvetica').fontSize(10).text('123 Commerce Street', 350, 70);
      doc.text('San Francisco, CA 94102', 350, 85);
      doc.text('United States', 350, 100);
      doc.text('support@partsbusinessfinder.com', 350, 115);

      // Bill to
      doc.font('Helvetica-Bold').fontSize(12).text('Bill To:', 50, 170);
      const customer = invoice.order.customer;
      doc.font('Helvetica').fontSize(10);
      if (customer.company) {
        doc.text(customer.company, 50, 190);
      }
      doc.text(`${customer.firstName || ''} ${customer.lastName || ''}`.trim() || customer.email, 50, 205);
      doc.text(customer.email, 50, 220);

      // Order items table
      let y = 260;
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Description', 50, y);
      doc.text('Qty', 350, y);
      doc.text('Unit Price', 400, y);
      doc.text('Total', 480, y);

      y += 20;
      doc.moveTo(50, y).lineTo(550, y).stroke();
      y += 10;

      doc.font('Helvetica').fontSize(9);

      // Order items
      for (const item of invoice.order.items) {
        doc.text(item.productName, 50, y, { width: 280 });
        doc.text(item.quantity.toString(), 350, y);
        doc.text(`$${parseFloat(item.unitPrice.toString()).toFixed(2)}`, 400, y);
        doc.text(`$${parseFloat(item.totalPrice.toString()).toFixed(2)}`, 480, y);
        y += 20;
      }

      // Subtotal, tax, shipping, total
      y += 10;
      doc.moveTo(400, y).lineTo(550, y).stroke();
      y += 20;

      const subtotal = parseFloat(invoice.subtotal.toString());
      const tax = parseFloat(invoice.tax.toString());
      const shipping = parseFloat(invoice.shipping.toString());
      const discount = parseFloat(invoice.discount.toString());
      const total = parseFloat(invoice.total.toString());

      doc.text('Subtotal:', 420, y);
      doc.text(`$${subtotal.toFixed(2)}`, 480, y);
      y += 15;

      if (tax > 0) {
        doc.text(`Tax (${invoice.taxRate}%):`, 420, y);
        doc.text(`$${tax.toFixed(2)}`, 480, y);
        y += 15;
      }

      if (shipping > 0) {
        doc.text('Shipping:', 420, y);
        doc.text(`$${shipping.toFixed(2)}`, 480, y);
        y += 15;
      }

      if (discount > 0) {
        doc.text('Discount:', 420, y);
        doc.text(`-$${discount.toFixed(2)}`, 480, y);
        y += 15;
      }

      doc.moveTo(400, y).lineTo(550, y).stroke();
      y += 20;

      doc.font('Helvetica-Bold').fontSize(12).text('Total:', 420, y);
      doc.text(`$${total.toFixed(2)} ${invoice.currency}`, 470, y);

      // Payment terms and notes
      y += 40;
      doc.font('Helvetica').fontSize(9);
      doc.text('Payment Terms:', 50, y);
      doc.text(invoice.paymentTerms, 50, y + 12);

      if (invoice.notes) {
        y += 30;
        doc.text('Notes:', 50, y);
        doc.text(invoice.notes, 50, y + 12, { width: 500 });
      }

      // Footer
      const pageCount = doc.bufferedPageRange().count;
      for (let i = 0; i < pageCount; i++) {
        doc.switchToPage(i);
        doc.fontSize(8).text(
          'Thank you for your business! For questions, contact support@partsbusinessfinder.com',
          50,
          doc.page.height - 50,
          { align: 'center' }
        );
      }

      doc.end();
    });
  } catch (error: any) {
    logger.error('Failed to generate invoice PDF', {
      invoiceId,
      error: error.message,
    });
    throw error;
  }
};

// Save invoice PDF to filesystem
export const saveInvoicePDF = async (invoiceId: string): Promise<string> => {
  try {
    const pdfBuffer = await generateInvoicePDF(invoiceId);

    // Create invoices directory if it doesn't exist
    const invoicesDir = path.join(process.cwd(), 'invoices');
    if (!fs.existsSync(invoicesDir)) {
      fs.mkdirSync(invoicesDir, { recursive: true });
    }

    // Save PDF file
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    const fileName = `${invoice.invoiceNumber}.pdf`;
    const filePath = path.join(invoicesDir, fileName);
    fs.writeFileSync(filePath, pdfBuffer);

    // Update invoice with PDF URL
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: { pdfUrl: `/invoices/${fileName}` },
    });

    return filePath;
  } catch (error: any) {
    logger.error('Failed to save invoice PDF', {
      invoiceId,
      error: error.message,
    });
    throw error;
  }
};

// Send invoice email
export const sendInvoiceEmail = async (invoiceId: string): Promise<void> => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        order: {
          include: {
            customer: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    const customer = invoice.order.customer;

    // Generate PDF if not already generated
    if (!invoice.pdfUrl) {
      await saveInvoicePDF(invoiceId);
    }

    const invoicePath = path.join(process.cwd(), 'invoices', `${invoice.invoiceNumber}.pdf`);

    // Email content
    const mailOptions = {
      from: `"Parts Business Finder" <${process.env.SMTP_FROM}>`,
      to: customer.email,
      subject: `Invoice ${invoice.invoiceNumber} - Parts Business Finder`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #0066cc; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9f9f9; }
            .invoice-details { background: white; padding: 15px; margin: 15px 0; border-left: 4px solid #0066cc; }
            .total { font-size: 18px; font-weight: bold; color: #0066cc; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            .button { display: inline-block; padding: 12px 24px; background: #0066cc; color: white; text-decoration: none; border-radius: 4px; margin: 10px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Invoice</h1>
            </div>
            <div class="content">
              <p>Dear ${customer.firstName || customer.company || 'Customer'},</p>
              <p>Thank you for your order! Your invoice is now available.</p>
              
              <div class="invoice-details">
                <p><strong>Invoice Number:</strong> ${invoice.invoiceNumber}</p>
                <p><strong>Invoice Date:</strong> ${invoice.createdAt.toLocaleDateString()}</p>
                <p><strong>Due Date:</strong> ${invoice.dueDate ? invoice.dueDate.toLocaleDateString() : 'Due upon receipt'}</p>
                <p><strong>Payment Terms:</strong> ${invoice.paymentTerms}</p>
              </div>

              <div class="invoice-details">
                <p><strong>Order Number:</strong> ${invoice.order.orderNumber}</p>
                <p><strong>Subtotal:</strong> $${parseFloat(invoice.subtotal.toString()).toFixed(2)}</p>
                <p><strong>Tax:</strong> $${parseFloat(invoice.tax.toString()).toFixed(2)}</p>
                <p><strong>Shipping:</strong> $${parseFloat(invoice.shipping.toString()).toFixed(2)}</p>
                <p class="total"><strong>Total:</strong> $${parseFloat(invoice.total.toString()).toFixed(2)} ${invoice.currency}</p>
              </div>

              <p>Your invoice is attached to this email as a PDF. You can also view and download your invoices from your account dashboard.</p>

              <p><a href="${process.env.FRONTEND_URL}/account/invoices/${invoice.id}" class="button">View Invoice Online</a></p>

              <p>If you have any questions, please don't hesitate to contact our support team.</p>
            </div>
            <div class="footer">
              <p>This email was sent by Parts Business Finder. For support, please email support@partsbusinessfinder.com</p>
            </div>
          </div>
        </body>
        </html>
      `,
      attachments: [
        {
          filename: `${invoice.invoiceNumber}.pdf`,
          path: invoicePath,
        },
      ],
    };

    await transporter.sendMail(mailOptions);

    logger.info('Invoice email sent successfully', {
      invoiceId,
      invoiceNumber: invoice.invoiceNumber,
      email: customer.email,
    });
  } catch (error: any) {
    logger.error('Failed to send invoice email', {
      invoiceId,
      error: error.message,
    });
    throw error;
  }
};

// Create invoice from order
export const createInvoiceFromOrder = async (orderId: string): Promise<any> => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        items: true,
      },
    });

    if (!order) {
      throw new Error('Order not found');
    }

    // Check if invoice already exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: { orderId },
    });

    if (existingInvoice) {
      return existingInvoice;
    }

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber();

    // Create invoice
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        orderId,
        customerId: order.customerId,
        currency: order.currency,
        subtotal: order.subtotal,
        shipping: order.shipping,
        tax: order.tax,
        discount: order.discount,
        total: order.total,
        paidAmount: order.paymentStatus === 'CAPTURED' ? order.total : 0,
        paidDate: order.paymentStatus === 'CAPTURED' ? order.createdAt : null,
        status: order.paymentStatus === 'CAPTURED' ? 'PAID' : 'SENT',
        paymentTerms: 'Net 0',
        taxRate: order.tax.gt(0) ? 10 : 0, // Default 10% if tax is applied
      },
    });

    logger.info('Invoice created from order', {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      orderId,
    });

    return invoice;
  } catch (error: any) {
    logger.error('Failed to create invoice from order', {
      orderId,
      error: error.message,
    });
    throw error;
  }
};

// Get invoice by number
export const getInvoiceByNumber = async (invoiceNumber: string) => {
  return await prisma.invoice.findUnique({
    where: { invoiceNumber },
    include: {
      order: {
        include: {
          customer: true,
          items: true,
        },
      },
    },
  });
};

// Get customer invoices
export const getCustomerInvoices = async (customerId: string, page: number = 1, limit: number = 20) => {
  const skip = (page - 1) * limit;

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where: { customerId },
      include: {
        order: {
          select: {
            orderNumber: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.invoice.count({ where: { customerId } }),
  ]);

  return {
    invoices,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Update invoice payment status
export const updateInvoicePayment = async (
  invoiceId: string,
  paidAmount: number,
  paidDate: Date = new Date()
) => {
  try {
    const invoice = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount: {
          increment: paidAmount,
        },
        paidDate,
        status: (parseFloat(invoiceTotal.toString()) <= paidAmount) ? 'PAID' : 'PARTIALLY_PAID',
      },
    });

    logger.info('Invoice payment updated', {
      invoiceId,
      paidAmount,
      paidDate,
      status: invoice.status,
    });

    return invoice;
  } catch (error: any) {
    logger.error('Failed to update invoice payment', {
      invoiceId,
      error: error.message,
    });
    throw error;
  }
};

// Helper function to get invoice total
async function invoiceTotal(invoiceId: string): Promise<number> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { total: true },
  });
  return parseFloat(invoice?.total?.toString() || '0');
}

export default {
  generateInvoiceNumber,
  generateInvoicePDF,
  saveInvoicePDF,
  sendInvoiceEmail,
  createInvoiceFromOrder,
  getInvoiceByNumber,
  getCustomerInvoices,
  updateInvoicePayment,
};
