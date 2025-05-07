* run the follwowing af 
 ```shell
    composer install
```

```shell
    npm install
```


* goto vite.config.ts and replace host value with your actual value which you can find by 

* for linux

``` shell
ifconfig
```
 * and for windows
 ```shell
 ipconfig
 ```

 * then run them in 2 separate terminals
 
 ```
 php artisan serve -- --host=0.0.0.0 --port=8000
 ```

 * and for vite run the below:
 ```
 npm run dev
 ```
