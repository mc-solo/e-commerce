export  interface ProductDetailsProps  {
    product: {
        id: number;
        title: string;
        description: string;
        price: number;
        condtion: string;
        location: string;
        category: string;
        images: Array<{
            path: string;
            is_primary:boolean;
            position:number;

        }>;
        seller_info: {
            name:string;
            email: string;
        };
        isOwner: boolean;
    }
}