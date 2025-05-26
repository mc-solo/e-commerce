FROM php:8.2-apache

# Install system dependencies
RUN apt-get update && apt-get install -y \
    libzip-dev zip git unzip curl gnupg \
    && docker-php-ext-install pdo_mysql zip \
    && a2enmod rewrite

# Set Apache document root to /public
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
RUN sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf && \
    sed -ri -e 's!/var/www/!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/apache2.conf /etc/apache2/conf-available/*.conf

# Install Composer
RUN curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer

# Install Node.js v18 and npm (Debian-based)
RUN curl -fsSL https://deb.nodesource.com/setup_18.x | bash - && \
    apt-get install -y nodejs

# Set working directory
WORKDIR /var/www/html

# Copy PHP dependencies files
COPY composer.json composer.lock ./

# Install PHP dependencies
RUN composer install --no-scripts --no-autoloader --prefer-dist --no-interaction

# Copy Node.js dependencies files
COPY package.json package-lock.json ./

# Clean out node_modules and reinstall cleanly
RUN rm -rf node_modules && npm ci && npm rebuild

# Copy the full application
COPY . .

# Build frontend assets (Vite)
RUN npm run build

# Optimize Composer autoload
RUN composer dump-autoload --optimize && \
    composer run-script post-autoload-dump

# Set correct permissions
RUN chown -R www-data:www-data storage bootstrap/cache
